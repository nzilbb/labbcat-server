<%@ page info="Serialization installation" isErrorPage="true"
    contentType = "application/json;charset=UTF-8"
    import = "nzilbb.labbcat.server.api.admin.Serialization" 
    import = "nzilbb.labbcat.server.api.RequestParameters" 
    import = "java.io.File" 
    import = "java.nio.file.Files" 
    import = "javax.json.Json" 
    import = "javax.json.JsonObject" 
    import = "javax.json.JsonWriter" 
%><%@ include file="../../base.jsp" %><%!
    File tempDir;
%><%{
    if (tempDir == null || !tempDir.exists()) {
      try {
        tempDir = Files.createTempDirectory(getClass().getSimpleName()).toFile();
      } catch (IOException x) {
        log("tempDir: " + x);
      }
    }
    Serialization handler = new Serialization(tempDir);
    initializeHandler(handler, request, response);
    JsonObject json = null;
    if ("GET".equals(request.getMethod())) { // GET
      json = handler.get(
        request.getPathInfo(),
        (status)->response.setStatus(status));
    } else if ("PUT".equals(request.getMethod())) { // PUT
      json = handler.put(
        request.getPathInfo(),
        parseParameters(request),
        (status)->response.setStatus(status));
    } else if ("POST".equals(request.getMethod())) { // POST
      // load multipart request parameters - the implementation depends on the servlet container:
      // Server info something like "Apache Tomcat/9.0.58 (Ubuntu)" or "Apache Tomcat/10.1.36"
      boolean tomcat9 = application.getServerInfo().matches(".*Tomcat/9.*");
      if (tomcat9) {
        %><jsp:include page="../../file-upload-tomcat9.jsp" /><%
          } else {
        %><jsp:include page="../../file-upload-tomcat10.jsp" /><%
      } 
      try (RequestParameters parameters =
           (RequestParameters) request.getAttribute("multipart-parameters")) {
        json = handler.post(
          parameters,
          (status)->response.setStatus(status));
      } // delete any temporary files
    } else if ("DELETE".equals(request.getMethod())) { // DELETE
      json = handler.delete(
        request.getPathInfo(),
        (status)->response.setStatus(status));
    } else if ("OPTIONS".equals(request.getMethod())) {
      response.addHeader("Allow", "OPTIONS, GET, PUT, POST, DELETE");
    } else {
      response.setStatus(HttpServletResponse.SC_METHOD_NOT_ALLOWED);
    }
    if (json != null) {
      JsonWriter writer = Json.createWriter(response.getWriter());
      writer.writeObject(json);   
      writer.close();
    }
}%>
