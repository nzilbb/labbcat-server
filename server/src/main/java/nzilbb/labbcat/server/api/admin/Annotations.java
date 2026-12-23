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
package nzilbb.labbcat.server.api.admin;

import java.io.File;
import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.Vector;
import java.util.function.Consumer;
import javax.json.Json;
import javax.json.JsonObject;
import javax.json.JsonObjectBuilder;
import nzilbb.ag.Layer;
import nzilbb.ag.MediaFile;
import nzilbb.ag.PermissionException;
import nzilbb.ag.Schema;
import nzilbb.ag.StoreException;
import nzilbb.labbcat.server.api.APIRequestHandler;
import nzilbb.labbcat.server.api.RequestParameters;
import nzilbb.labbcat.server.api.RequiredRole;
import nzilbb.labbcat.server.db.SqlGraphStoreAdministration;
import nzilbb.util.IO;

/**
 * <tt>/api/admin/annotations/<var>layerId</var></tt>
 * : Information/management of annotations on a given layer.
 *  <p> The following operations, specified by the HTTP method, are supported:
 *   <dl>
 *    <dt> GET </dt><dd> Get statistics about the given layer. 
 *     <ul>
 *      <li><em> Response Body </em> - A JSON-encoded array of objects with the following
 *       attributes:
 *   <dl>
 *    <dt> annotation_count </dt><dd> The total number of annotations on the layer. </dd>
 *    <dt> manual_label_count </dt><dd> The number of manually created/confirmed annotations. </dd>
 *    <dt> manual_offset_count </dt><dd> The number of annotations that were manually aligned. </dd>
 *    <dt> automatic_offset_count </dt><dd> The number of annotations that were automatically aligned. </dd>
 *   </dl>
 *      </li>
 *      <li><em> Response Status </em>
 *        <ul>
 *         <li><em> 200 </em> : The layer information was successfully returned. </li>
 *         <li><em> 400 </em> : No layer ID was specified. </li>
 *         <li><em> 404 </em> : The specified layer was not found. </li>
 *        </ul>
 *      </li>
 *     </ul></dd> 
 *    <dt> POST </dt><dd> Copy annotations from a given other layer to the layer
 *     identified by the last part of the URL path.
 *     <ul>
 *      <li><em> Request Parameter </em> - The following HTTP parameter must be specified:
 *   <dl>
 *    <dt> source </dt><dd> The ID of the layer that annotations should be copied from. </dd>
 *   </dl>
 *      </li>
 *      <li><em> Response Body </em> - The normal JSON-encoded response envelope,
 *       with the "model" set to the number of new annotations created.
 *      </li>
 *      <li><em> Response Status </em>
 *        <ul>
 *         <li><em> 200 </em> : Annotations were created by copying from the <q>source</q> layer. </li>
 *         <li><em> 400 </em> : No source layer was specified, or no destination layer was specified. </li>
 *         <li><em> 404 </em> : The source layer, or the destination layer, was not found. </li>
 *        </ul>
 *      </li>
 *     </ul></dd> 
 *    <dt> DELETE </dt><dd> Delete all annotations on the given layer.
 *     <ul>
 *      <li><em> Request Body </em> - none. </li>
 *      <li><em> Response Body </em> - The normal JSON-encoded response envelope,
 *       with the "model" set to the number of annotations deleted.
 *      </li>
 *      <li><em> Response Status </em>
 *        <ul>
 *         <li><em> 200 </em> : The layer information was successfully returned. </li>
 *         <li><em> 400 </em> : No layer ID was specified. </li>
 *         <li><em> 404 </em> : The specified layer was not found. </li>
 *        </ul>
 *      </li>
 *     </ul></dd> 
 *   </dl>
 *  </li>
 * @author Robert Fromont robert@fromont.net.nz
 */
@RequiredRole("admin")
public class Annotations extends APIRequestHandler {

  File dirFiles;
  
  /**
   * Constructor.
   * @param dirFiles The 'files' directory than contains all corpus subdirectories.
   */
  public Annotations(File dirFiles) {
    this.dirFiles = dirFiles;
  } // end of constructor
  
  /**
   * GET handler - list annotation statistics for the given layer.
   * @param pathInfo The URL path.
   * @param httpStatus Receives the response status code, in case of error.
   * @return A JSON object as the request response.
   */
  public JsonObject get(String pathInfo, Consumer<Integer> httpStatus) {
    try {
      SqlGraphStoreAdministration store = getStore();
      try {
        if (!hasAccess(store.getConnection())) { 
          httpStatus.accept(SC_FORBIDDEN);
          return null;
        }
        if (pathInfo == null || pathInfo.length() <= 1) {
          httpStatus.accept(SC_BAD_REQUEST);
          return failureResult("No ID specified.");
        }
        String layerId = pathInfo.replaceAll("^/",""); // strip leading slash
        if (layerId.length() == 0) {
          httpStatus.accept(SC_BAD_REQUEST);
          return failureResult("No ID specified."); // TODO i18n
        }
        Layer layer = store.getLayer(layerId);
        if (layer == null) {
          httpStatus.accept(SC_BAD_REQUEST);
          return failureResult("Invalid ID: {0}", layerId); // TODO i18n
        }
        // must be a temporal layer
        if (!layer.containsKey("scope")) {
          httpStatus.accept(SC_BAD_REQUEST);
          return failureResult("Invalid ID: {0}", layerId); // TODO i18n
        }
        JsonObjectBuilder model = Json.createObjectBuilder()
          .add("annotation_count", store.countMatchingAnnotations(
                 "layer.id = '"+layerId+"'")) // TODO escape ID
          .add("manual_label_count", store.countMatchingAnnotations(
                 "layer.id = '"+layerId+"' AND confidence >= 100"))
          .add("manual_offset_count", store.countMatchingAnnotations(
                 "layer.id = '"+layerId+"' AND end.confidence >= 100 OR start.confidence >= 100"))
          .add("automatic_offset_count", store.countMatchingAnnotations(
                 "layer.id = '"+layerId+"' AND end.confidence == 50 OR start.confidence == 50"));
        return successResult(model.build(), null);
      } finally {
        cacheStore(store);
      }
    } catch (PermissionException x) {
      httpStatus.accept(SC_FORBIDDEN);
      return failureResult(x);
    } catch (SQLException x) {
      context.servletLog(pathInfo + " " + x);
      httpStatus.accept(SC_INTERNAL_SERVER_ERROR);
      return failureResult(x);
    } catch (Exception x) {
      context.servletLog(pathInfo + " " + x);
      httpStatus.accept(SC_INTERNAL_SERVER_ERROR);
      return failureResult(x);
    }
  }
  
  /**
   * POST handler - copies annotations from a source layer.
   * @param pathInfo The URL path.
   * @param parameters The request's HTTP parameters.
   * @param httpStatus Receives the response status code, in case of error.
   * @return A JSON object as the request response where the model is
   * the number of annotations created, or null if a failure occurred.
   */
  @SuppressWarnings("rawtypes")
  public JsonObject post(String pathInfo, RequestParameters parameters, Consumer<Integer> httpStatus) {
    try {
      SqlGraphStoreAdministration store = getStore();
      try {
        if (!hasAccess(store.getConnection())) { 
          httpStatus.accept(SC_FORBIDDEN);
        }

        if (pathInfo == null || pathInfo.length() <= 1) {
          httpStatus.accept(SC_BAD_REQUEST);
          return failureResult("No ID specified.");
        }
        String destinationLayerId = pathInfo.replaceAll("^/",""); // strip leading slash
        if (destinationLayerId.length() == 0) {
          httpStatus.accept(SC_BAD_REQUEST);
          return failureResult("No ID specified."); // TODO i18n
        }
        Schema schema = store.getSchema();
        // can't be system layer
        if (destinationLayerId.equalsIgnoreCase(schema.getWordLayerId())
            || destinationLayerId.equalsIgnoreCase(schema.getUtteranceLayerId())
            || destinationLayerId.equalsIgnoreCase(schema.getTurnLayerId())) {
          httpStatus.accept(SC_BAD_REQUEST);
          return failureResult("Invalid ID: {0}", destinationLayerId); // TODO i18n
        }
        Layer destinationLayer = schema.getLayer(destinationLayerId);
        if (destinationLayer == null) {
          httpStatus.accept(SC_BAD_REQUEST);
          return failureResult("Invalid ID: {0}", destinationLayerId); // TODO i18n
        }
        // must be a temporal layer
        if (!destinationLayer.containsKey("scope")) {
          httpStatus.accept(SC_BAD_REQUEST);
          return failureResult("Invalid ID: {0}", destinationLayerId); // TODO i18n
        }
        
        String sourceLayerId = parameters.getString("source");
        if (sourceLayerId == null || sourceLayerId.length() == 0) {
          httpStatus.accept(SC_BAD_REQUEST);
          return failureResult("No source ID specified."); // TODO i18n
        }
        Layer sourceLayer = schema.getLayer(sourceLayerId);
        if (sourceLayer == null) {
          httpStatus.accept(SC_BAD_REQUEST);
          return failureResult("Invalid ID: {0}", sourceLayerId); // TODO i18n
        }
        // must be a temporal layer
        if (!sourceLayer.containsKey("scope")) {
          httpStatus.accept(SC_BAD_REQUEST);
          return failureResult("Invalid ID: {0}", destinationLayerId); // TODO i18n
        }
        if (sourceLayerId.equals(destinationLayerId)) {
          httpStatus.accept(SC_BAD_REQUEST);
          return failureResult(
            "Source and destination cannot be the same: {0}", sourceLayerId); // TODO i18n
        }

        Connection connection = store.getConnection();
        String fieldList = "ag_id, label, label_status, start_anchor_id, end_anchor_id";
        String order = "annotation_id";
        if (schema.getTurnLayerId().equals(destinationLayer.getParentId())) {
          fieldList += ", turn_annotation_id";
          order = "turn_annotation_id, annotation_id";
	} else if (schema.getWordLayerId().equals(destinationLayer.getParentId())) {
          fieldList += ", turn_annotation_id, ordinal_in_turn, word_annotation_id";
          order = "turn_annotation_id, ordinal_in_turn, annotation_id";
	} else if ("segment".equals(destinationLayer.getParentId())) {
          fieldList += ", turn_annotation_id, ordinal_in_turn, word_annotation_id, ordinal_in_word, segment_annotation_id";
          order = "turn_annotation_id, ordinal_in_turn, word_annotation_id, ordinal_in_word, annotation_id";
        }
        try (PreparedStatement sql = connection.prepareStatement(
               "INSERT INTO annotation_layer_" + destinationLayer.get("layer_id")
               + " (" + fieldList + ")"
               +" SELECT " + fieldList
               +" FROM annotation_layer_" + sourceLayer.get("layer_id")
               +" ORDER BY annotation_id")) {
          long annotationCount = sql.executeUpdate();
          return successResult(
            annotationCount, "Copied {0} {0,choice,0#annotations|1#annotation|1<annotations}", annotationCount); // TODO i18n
        }
      } finally {
        cacheStore(store);
      }
    } catch (PermissionException x) {
      httpStatus.accept(SC_FORBIDDEN);
      return failureResult(x);
    } catch (SQLException x) {
      context.servletLog(x);
      httpStatus.accept(SC_INTERNAL_SERVER_ERROR);
      return failureResult(x);
    } catch (Exception x) {
      context.servletLog(x);
      httpStatus.accept(SC_INTERNAL_SERVER_ERROR);
      return failureResult(x);
    }
  }
  
  /**
   * DELETE handler - delete all annotations from a given layer.
   * @param pathInfo The URL path.
   * @param httpStatus Receives the response status code, in case of error.
   * @return A JSON object as the request response where the model is
   * the number of annotations deleted, or null if a failure occurred.
   */
  @SuppressWarnings("rawtypes")
  public JsonObject delete(String pathInfo, Consumer<Integer> httpStatus) {
    try {
      SqlGraphStoreAdministration store = getStore();
      try {
        if (!hasAccess(store.getConnection())) { 
          httpStatus.accept(SC_FORBIDDEN);
        }
        if (pathInfo == null || pathInfo.length() <= 1) {
          httpStatus.accept(SC_BAD_REQUEST);
          return failureResult("No ID specified.");
        }
        String layerId = pathInfo.replaceAll("^/",""); // strip leading slash
        if (layerId.length() == 0) {
          httpStatus.accept(SC_BAD_REQUEST);
          return failureResult("No ID specified."); // TODO i18n
        }
        Schema schema = store.getSchema();
        // can't be system layer
        if (layerId.equalsIgnoreCase(schema.getWordLayerId())
            || layerId.equalsIgnoreCase(schema.getUtteranceLayerId())
            || layerId.equalsIgnoreCase(schema.getTurnLayerId())) {
          httpStatus.accept(SC_BAD_REQUEST);
          return failureResult("Invalid ID: {0}", layerId); // TODO i18n
        }
        Layer layer = schema.getLayer(layerId);
        if (layer == null) {
          httpStatus.accept(SC_BAD_REQUEST);
          return failureResult("Invalid ID: {0}", layerId); // TODO i18n
        }
        // must be a temporal layer
        if (!layer.containsKey("scope")) {
          httpStatus.accept(SC_BAD_REQUEST);
          return failureResult("Invalid ID: {0}", layerId); // TODO i18n
        }

        Connection connection = store.getConnection();
        try (PreparedStatement sql = connection.prepareStatement(
               "DELETE FROM annotation_layer_" + layer.get("layer_id"))) {
          long annotationCount = sql.executeUpdate();
          
          // could the annotations have files?
          if (layer.getType().indexOf('/') > 0) { // a MIME type
            String ext = MediaFile.MimeTypeToSuffix().get(layer.getType());
            if (ext == null) { // not a known MIME type
              // just use whatever's after the slash
              ext = layer.getType().substring(layer.getType().indexOf('/')+1);
            }
            // The location is structured: 
            // files/{corpus}/{episode}/{ext}/{transcript}/{layer}/{annotation.id}.{ext}
            for (String corpusId : store.getCorpusIds()) {
              File dirCorpus = new File(dirFiles, corpusId);
              if (!dirCorpus.exists()) continue;
              for (File dirEpisode : dirCorpus.listFiles()) {
                File dirExt = new File(dirEpisode, ext);
                if (dirExt.exists() && dirExt.isDirectory()) {
                  for (File dirTranscript : dirExt.listFiles()) {
                    File dirLayer = new File(dirTranscript, layerId);
                    if (dirLayer.exists() && dirLayer.isDirectory()) {
                      if (!IO.RecursivelyDelete(dirLayer)) {
                        context.servletLog(
                          layerId + " : Could not delete " + dirLayer.getPath());
                      }
                    } // layer directory exists
                  } // next transcript 
                } // ext directory exists
              } // next episode
            } // next corpus
          }
          
          return successResult(
            annotationCount,
            "Deleted {0} {0,choice,0#annotations|1#annotation|1<annotations}",
            annotationCount); // TODO i18n
        }
      } finally {
        cacheStore(store);
      }
    } catch (PermissionException x) {
      httpStatus.accept(SC_FORBIDDEN);
      return failureResult(x);
    } catch (SQLException x) {
      context.servletLog(x);
      httpStatus.accept(SC_INTERNAL_SERVER_ERROR);
      return failureResult(x);
    } catch (Exception x) {
      context.servletLog(x);
      httpStatus.accept(SC_INTERNAL_SERVER_ERROR);
      return failureResult(x);
    }
  }  
} // end of class Annotations
