//
// Copyright 2026 New Zealand Institute of Language, Brain and Behaviour, 
// University of Canterbury
// Written by Robert Fromont - robert.fromont@canterbury.ac.nz
//
//    This file is part of LaBB-CAT.
//
//    LaBB-CAT is free software; you can redistribute it and/or modify
//    it under the terms of the GNU Affero General Public License as published by
//    the Free Software Foundation; either version 3 of the License, or
//    (at your option) any later version.
//
//    LaBB-CAT is distributed in the hope that it will be useful,
//    but WITHOUT ANY WARRANTY; without even the implied warranty of
//    MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
//    GNU General Public License for more details.
//
//    You should have received a copy of the GNU General Public License
//    along with LaBB-CAT; if not, write to the Free Software
//    Foundation, Inc., 59 Temple Place, Suite 330, Boston, MA  02111-1307  USA
//
package nzilbb.labbcat.server.api.admin.elicit.task;

import java.io.File;
import java.io.FileInputStream;
import java.io.FilenameFilter;
import java.io.IOException;
import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.HashMap;
import java.util.Optional;
import java.util.Vector;
import java.util.function.Consumer;
import javax.json.Json;
import javax.json.JsonArray;
import javax.json.JsonArrayBuilder;
import javax.json.JsonException;
import javax.json.JsonObject;
import javax.json.JsonObjectBuilder;
import nzilbb.ag.PermissionException;
import nzilbb.ag.StoreException;
import nzilbb.labbcat.server.api.APIRequestHandler;
import nzilbb.labbcat.server.api.RequestParameters;
import nzilbb.labbcat.server.api.RequiredRole;
import nzilbb.labbcat.server.api.admin.elicit.Steps;
import nzilbb.labbcat.server.api.admin.elicit.Tasks;
import nzilbb.labbcat.server.db.SqlGraphStoreAdministration;
import nzilbb.util.IO;

/**
 * Servlet that allows a full task definition to be copied from an existing task.
 * <h4>/api/admin/elicit/task/copy</h4>
 *  <p> The following operation, specified by the HTTP method, is supported:
 *   <dl>
 *    <dt> POST </dt><dd> Copy an existing task definition.
 *     <ul>
 *      <li><em> Request Parameters </em> - URL-encoded parameters are:
 *        <ul>
 *         <li><em> source_task_id </em> : The existing task's numeric ID.</li>
 *         <li><em> task_name </em> : The new task's name.</li>
 *        </ul>
 *      </li>
 *      <li><em> Response Body </em> - the standard JSON envelope, with the model as an
 *       object with the following attributes:
 *      <dl>
 *        <dt> task_id </dt><dd> The database ID of the new elicitation task. </dd>
 *        <dt> task_name </dt><dd> The name of the elicitation task. </dd>
 *      </dl>
 *      </li>
 *      <li><em> Response Status </em>
*        <ul>
 *         <li><em> 201 </em> : The new task was successfully created.</li>
 *         <li><em> 404 </em> : source_task_id was invalid. </li> 
 *        </ul>
 *      </li>
 *     </ul></dd> 
 *   </dl>
 *  </li>
 * @author Robert Fromont robert@fromont.net.nz
 */
@RequiredRole("admin")
public class Copy extends APIRequestHandler { // TODO test
  
  /**
   * Default constructor.
   */
  public Copy() {
  } // end of constructor
  
  /**
   * POST handler - receive an uploaded stimulus file.
   * @param parameters Request parameter map.
   * @param httpStatus Receives the response status code, in case of error.
   * @return JSON-encoded object representing the response
   */
  @SuppressWarnings("rawtypes")
  public JsonObject post(RequestParameters parameters, Consumer<Integer> httpStatus) {
    
    try {
      SqlGraphStoreAdministration store = getStore();
      try {
        if (!hasAccess(store.getConnection())) {
          httpStatus.accept(SC_FORBIDDEN);
          return null;
        }
        String task_id = parameters.getString("source_task_id");
        if (task_id == null || task_id.trim().length() == 0) {
          httpStatus.accept(SC_BAD_REQUEST);
          return failureResult("No ID specified.");
        }
        int taskId = -1;
        
        try {
          taskId = Integer.parseInt(task_id);
        } catch(NumberFormatException exception) {
          httpStatus.accept(SC_BAD_REQUEST);
          return failureResult("Invalid ID: {0}", task_id); // TODO i18n
        }
        String taskName = parameters.getString("task_name");
        if (taskName == null || taskName.trim().length() == 0) {
          httpStatus.accept(SC_BAD_REQUEST);
          return failureResult("No name specified."); // TODO i18n
        }
        Connection connection = store.getConnection();

        // next ID
        int newTaskId = -1;
        try (PreparedStatement sql = connection.prepareStatement(
               "SELECT COALESCE(max(task_id) + 1, 1) FROM elicitation_task")) {
          try (ResultSet rs = sql.executeQuery()) {
            rs.next();
            newTaskId = rs.getInt(1);
          }
	}
	 
        // copy main record
        try (PreparedStatement sql = connection.prepareStatement(
               "INSERT INTO elicitation_task"
               +" (task_id, task_name, description, corpus_name, transcript_type,"
               +" preamble, consent, endUrl)"
               +" SELECT ?, ?, description, corpus_name, transcript_type,"
               +" preamble, consent, endUrl"
               +" FROM elicitation_task WHERE task_id = ?")) {
          sql.setInt(1, newTaskId);
          sql.setString(2, taskName);
          sql.setInt(3, taskId);
          if (sql.executeUpdate() == 0) { // no rows
            // task_id doesn't exist
            httpStatus.accept(SC_NOT_FOUND);
            return failureResult("Invalid ID: {0}", task_id); // TODO i18n
          }
        }

        // copy other tables
        try (PreparedStatement sql = connection.prepareStatement(
               "INSERT INTO elicitation_step"
               +" (task_id, step_id, display_order, title, prompt, transcript,"
               +" record, max_seconds, suppress_next, next_delay_seconds, image,"
               +" countdown_seconds, group_id, tags, parent_id, sample, step_count,"
               +" attribute, condition_attribute, condition_value, validation_javascript,"
               +" prompt_before_recording, prompt_during_recording, prompt_after_recording)"
               +" SELECT ?, step_id, display_order, title, prompt, transcript, record,"
               +" max_seconds, suppress_next, next_delay_seconds, image,"
               +" countdown_seconds, group_id, tags, parent_id, sample, step_count,"
               +" attribute, condition_attribute, condition_value, validation_javascript,"
               +" prompt_before_recording, prompt_during_recording, prompt_after_recording"
               +" FROM elicitation_step WHERE task_id = ?")) {
          sql.setInt(1, newTaskId);
          sql.setInt(2, taskId);
          sql.executeUpdate();
        }
	 
        try (PreparedStatement sql = connection.prepareStatement(
               "INSERT INTO elicitation_resource_string"
               +" (task_id, resource_id, message, help)"
               +" SELECT ?, resource_id, message, help"
               +" FROM elicitation_resource_string WHERE task_id = ?")) {
          sql.setInt(1, newTaskId);
          sql.setInt(2, taskId);
          sql.executeUpdate();
        }
      
        try (PreparedStatement sql = connection.prepareStatement(
               "INSERT INTO elicitation_speaker_attribute"
               +" (task_id, attribute, label, description, display_order,"
               +" condition_attribute, condition_value, validation_javascript)"
               +" SELECT ?, attribute, label, description, display_order,"
               +" condition_attribute, condition_value, validation_javascript"
               +" FROM elicitation_speaker_attribute WHERE task_id = ?")) {
          sql.setInt(1, newTaskId);
          sql.setInt(2, taskId);
          sql.executeUpdate();
        }
      
        try (PreparedStatement sql = connection.prepareStatement(
               "INSERT INTO elicitation_speaker_attribute_option"
               +" (task_id, attribute, value, description)"
               +" SELECT ?, attribute, value, description"
               +" FROM elicitation_speaker_attribute_option WHERE task_id = ?")) {
          sql.setInt(1, newTaskId);
          sql.setInt(2, taskId);
          sql.executeUpdate();
        }
      
        try (PreparedStatement sql = connection.prepareStatement(
               "INSERT INTO elicitation_transcript_attribute"
               +" (task_id, attribute, label, description, display_order,"
               +" condition_attribute, condition_value, validation_javascript)"
               +" SELECT ?, attribute, label, description, display_order,"
               +" condition_attribute, condition_value, validation_javascript"
               +" FROM elicitation_transcript_attribute WHERE task_id = ?")) {
          sql.setInt(1, newTaskId);
          sql.setInt(2, taskId);
          sql.executeUpdate();
        }
      
        try (PreparedStatement sql = connection.prepareStatement(
               "INSERT INTO elicitation_transcript_attribute_option"
               +" (task_id, attribute, value, description)"
               +" SELECT ?, attribute, value, description"
               +" FROM elicitation_transcript_attribute_option WHERE task_id = ?")) {
          sql.setInt(1, newTaskId);
          sql.setInt(2, taskId);
          sql.executeUpdate();
        }
      
        try (PreparedStatement sql = connection.prepareStatement(
               "INSERT INTO elicitation_transcript_attribute"
               +" (task_id, attribute, label, description, display_order,"
               +" condition_attribute, condition_value, validation_javascript)"
               +" SELECT ?, attribute, label, description, display_order,"
               +" condition_attribute, condition_value, validation_javascript"
               +" FROM elicitation_transcript_attribute WHERE task_id = ?")) {
          sql.setInt(1, newTaskId);
          sql.setInt(2, taskId);
          sql.executeUpdate();
        }
        httpStatus.accept(SC_CREATED);
        JsonObjectBuilder jsonResult = Json.createObjectBuilder()
          .add("task_id", newTaskId)
          .add("task_name", taskName);
        return successResult(jsonResult.build(), "Copied task as {0}", taskName);
      } finally {
        cacheStore(store);
      }
    } catch (PermissionException x) {
      httpStatus.accept(SC_FORBIDDEN);
      return failureResult(x);
    } catch (SQLException x) {
      System.err.println("task.Copy: " + x);
      x.printStackTrace(System.err);
      httpStatus.accept(SC_INTERNAL_SERVER_ERROR);
      return failureResult("Cannot connect to database: {0}", x.getMessage());
    }
  }
} // end of class Copy
