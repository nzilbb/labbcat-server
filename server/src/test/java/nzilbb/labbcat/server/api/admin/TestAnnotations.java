//
// Copyright 2026 New Zealand Institute of Language, Brain and Behaviour, 
// University of Canterbury
// Written by Robert Fromont - robert.fromont@canterbury.ac.nz
//
//    This file is part of LaBB-CAT.
//
//    LaBB-CAT is free software; you can redistribute it and/or modify
//    it under the terms of the GNU General Public License as published by
//    the Free Software Foundation; either version 2 of the License, or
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
	      
import org.junit.*;
import static org.junit.Assert.*;

import java.io.*;
import java.net.*;
import java.util.Arrays;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.stream.Collectors;
import javax.json.JsonNumber;
import javax.json.JsonObject;
import nzilbb.ag.Anchor;
import nzilbb.ag.Annotation;
import nzilbb.ag.Constants;
import nzilbb.ag.Graph;
import nzilbb.ag.Layer;
import nzilbb.ag.MediaFile;
import nzilbb.ag.MediaTrackDefinition;
import nzilbb.ag.PermissionException;
import nzilbb.ag.StoreException;
import nzilbb.labbcat.LabbcatAdmin;
import nzilbb.labbcat.Response;
import nzilbb.labbcat.ResponseException;
import nzilbb.labbcat.http.HttpRequestGet;
import nzilbb.labbcat.http.HttpRequestPost;

/**
 * These tests assume that there is a working LaBB-CAT instance with the latest version of
 * nzilbb.labbcat.server.jar installed.
 */
public class TestAnnotations {
  static String labbcatUrl = "http://localhost:8080/labbcat/";
  static String username = "labbcat";
  static String password = "labbcat";
  static LabbcatAdmin l;
  static String readonly_username = "readonly";
  static String readonly_password = "labbcat";
  static LabbcatAdmin ro;

  @BeforeClass public static void setup() {

    try {
      l = new LabbcatAdmin(labbcatUrl, username, password);
      l.setBatchMode(true);
      ro = new LabbcatAdmin(labbcatUrl, readonly_username, readonly_password);
      ro.setBatchMode(true);
      
    } catch(Exception exception) {
      fail("Could not set up: " + exception);
    }
  }
  
  /**
   * Test /api/admin/annotation endpoint for getting annotation stats.
   */
  @Test public void basicStats() throws Exception {
    
    // get annotation stats for layer
    HttpRequestGet read = l.get("api/admin/annotations/word")
      .setHeader("Accept", "application/json");
    Response response = new Response(read.get(), false);
    response.checkForErrors();
    JsonObject stats = (JsonObject)response.getModel();
    assertNotNull("Stats returned", stats);
    assertTrue("annotation_count included", stats.containsKey("annotation_count"));
    assertTrue("manual_label_count included", stats.containsKey("manual_label_count"));
    assertTrue("manual_offset_count included", stats.containsKey("manual_offset_count"));
    assertTrue("automatic_offset_count included", stats.containsKey("automatic_offset_count"));
    assertTrue("annotation_count positive integer",
               stats.getInt("annotation_count") > 0);
    
  }  

  /**
   * Test /api/admin/annotation endpoint for copying annotations and deleting them.
   */
  @Test public void copyDelete() throws Exception {

    // get word token count
    HttpRequestGet read = l.get("api/admin/annotations/word")
      .setHeader("Accept", "application/json");
    Response response = new Response(read.get(), false);
    response.checkForErrors();
    JsonObject stats = (JsonObject)response.getModel();
    int wordCount = stats.getInt("annotation_count");
    
    // create a layer to test with
    Layer layer = new Layer("TestAnnotations", "Unit-test layer")
      .setParentId("word");
    try {
      layer = l.newLayer(layer);
    
      // get annotation stats for layer
      read = l.get("api/admin/annotations/TestAnnotations")
        .setHeader("Accept", "application/json");
      response = new Response(read.get(), false);
      response.checkForErrors();
      stats = (JsonObject)response.getModel();
      assertEquals("annotation_count zero",
                   0, stats.getInt("annotation_count"));

      // copy words into layer
      HttpRequestPost copy = l.post("api/admin/annotations/TestAnnotations")
        .setHeader("Accept", "application/json");
      response = new Response(copy.post("source", "word"), false);
      for (String message : response.getMessages()) System.out.println(message);
      response.checkForErrors();
      int createdCount = ((JsonNumber)response.getModel()).intValue();
      assertEquals("number of created annotations correct",
                   wordCount, createdCount);
      
      // now there are annotations
      read = l.get("api/admin/annotations/TestAnnotations")
        .setHeader("Accept", "application/json");
      response = new Response(read.get(), false);
      response.checkForErrors();
      stats = (JsonObject)response.getModel();
      assertEquals("annotation_count correct",
                   wordCount, stats.getInt("annotation_count"));
      
      // delete words from layer
      HttpRequestPost delete = l.delete("api/admin/annotations/TestAnnotations")
        .setHeader("Accept", "application/json");
      response = new Response(delete.post(), false);      
      response.checkForErrors();
      for (String message : response.getMessages()) System.out.println(message);
      int deletedCount = ((JsonNumber)response.getModel()).intValue();
      assertEquals("number of deleted annotations correct",
                   wordCount, deletedCount);

      read = l.get("api/admin/annotations/TestAnnotations")
        .setHeader("Accept", "application/json");
      response = new Response(read.get(), false);
      response.checkForErrors();
      stats = (JsonObject)response.getModel();
      assertEquals("annotation_count zero again",
                   0, stats.getInt("annotation_count"));

    } finally { // remove layer we created
      try {
        l.deleteLayer(layer.getId());
      } catch(Exception exception) {
        System.out.println(""+exception);
      }
    }
    
  }  

  /** Ensure functions only accept valid parameters. */
  @Test public void validation() throws StoreException, PermissionException {

    // create a layer to test with
    Layer layer = new Layer("TestAnnotations", "Unit-test layer")
      .setParentId("word");
    try {
      layer = l.newLayer(layer);
      
      try {
        HttpRequestGet read = l.get("api/admin/annotations/")
          .setHeader("Accept", "application/json");
        Response response = new Response(read.get(), false);
        response.checkForErrors();
        fail("Should fail with no layer specified.");
      } catch (Exception x) {
        System.out.println(""+x);
      }
    
      try {
        HttpRequestGet read = l.get("api/admin/annotations/nonexistent")
          .setHeader("Accept", "application/json");
        Response response = new Response(read.get(), false);
        response.checkForErrors();
        fail("Should fail with nonexistent layer specified.");
      } catch (Exception x) {
        System.out.println(""+x);
      }
    
      try {
        HttpRequestGet read = l.get("api/admin/annotations/trancript_language")
          .setHeader("Accept", "application/json");
        Response response = new Response(read.get(), false);
        response.checkForErrors();
        fail("Should fail with non-temporal layer specified.");
      } catch (Exception x) {
        System.out.println(""+x);
      }
    
      try {
        HttpRequestGet read = l.get("api/admin/annotations/trancript_language")
          .setHeader("Accept", "application/json");
        Response response = new Response(read.get(), false);
        response.checkForErrors();
        fail("Should fail with non-temporal layer specified.");
      } catch (Exception x) {
        System.out.println(""+x);
      }

      try {
        HttpRequestPost copy = l.post("api/admin/annotations/TestAnnotations")
          .setHeader("Accept", "application/json");
        // copy from self
        Response response = new Response(copy.post("source", "TestAnnotations"), false);
        response.checkForErrors();
        fail("Should fail copying to self.");
      } catch (Exception x) {
        System.out.println(""+x);
      }
      
      try {
        HttpRequestPost copy = l.post("api/admin/annotations/word")
          .setHeader("Accept", "application/json");
        Response response = new Response(copy.post("source", "TestAnnotations"), false);
        response.checkForErrors();
        fail("Should fail copying to word layer.");
      } catch (Exception x) {
        System.out.println(""+x);
      }
      try {
        HttpRequestPost copy = l.post("api/admin/annotations/utterance")
          .setHeader("Accept", "application/json");
        Response response = new Response(copy.post("source", "TestAnnotations"), false);
        response.checkForErrors();
        fail("Should fail copying to utterance layer.");
      } catch (Exception x) {
        System.out.println(""+x);
      }
      try {
        HttpRequestPost copy = l.post("api/admin/annotations/turn")
          .setHeader("Accept", "application/json");
        Response response = new Response(copy.post("source", "TestAnnotations"), false);
        response.checkForErrors();
        fail("Should fail copying to turn layer.");
      } catch (Exception x) {
        System.out.println(""+x);
      }      
      
    } finally { // remove layer we created
      try {
        l.deleteLayer(layer.getId());
      } catch(Exception exception) {
        System.out.println(""+exception);
      }
    }
  }
  
  /** Ensure only admin users can access functions. */
  @Test public void adminAccessEnforced()
    throws StoreException, PermissionException, IOException {
    
    // create a layer to test with
    Layer layer = new Layer("TestAnnotations", "Unit-test layer")
      .setParentId("word");
    try {
      layer = l.newLayer(layer);
      
      try {
        HttpRequestGet read = ro.get("api/admin/annotations/word")
          .setHeader("Accept", "application/json");
        Response response = new Response(read.get(), false);
        response.checkForErrors();
        fail("Can't read annotations as non-admin user");
      } catch(ResponseException x) {
        // System.out.println(""+x);
      }
      
      try {
        HttpRequestPost copy = ro.post("api/admin/annotations/TestAnnotations")
          .setHeader("Accept", "application/json");
        Response response = new Response(copy.post("source", "word"), false);
        response.checkForErrors();
        fail("Can't copy annotations as non-admin user");
      } catch(ResponseException x) {
        // System.out.println(""+x);
      }
      
      try {
        HttpRequestPost delete = ro.delete("api/admin/annotations/TestAnnotations")
          .setHeader("Accept", "application/json");
        Response response = new Response(delete.post(), false);
        response.checkForErrors();
        fail("Can't delete annotations as non-admin user");
      } catch(ResponseException x) {
        // System.out.println(""+x);
      }
      
    } finally { // remove layer we created
      try {
        l.deleteLayer(layer.getId());
      } catch(Exception exception) {
        // System.out.println(""+exception);
      }
    }
  }

  /**
   * Directory for text files.
   * @see #getDir()
   */
  protected static File fDir;
  /**
   * Getter for {@link #fDir}: Directory for text files.
   * @return Directory for text files.
   */
  public static File getDir() { 
    if (fDir == null) {
      try {
        URL urlThisClass = TestAnnotations.class.getResource(
          TestAnnotations.class.getSimpleName() + ".class");
        File fThisClass = new File(urlThisClass.toURI());
        fDir = fThisClass.getParentFile();
      } catch(Throwable t) {
        System.out.println("" + t);
      }
    }
    return fDir; 
  }

  public static void main(String args[]) {
    org.junit.runner.JUnitCore.main("nzilbb.labbcat.server.api.admin.TestAnnotations");
  }
}
