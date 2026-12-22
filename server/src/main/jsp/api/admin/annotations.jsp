<%@ page info="Annotations" isErrorPage="true"
    contentType = "application/json;charset=UTF-8"
    import = "nzilbb.labbcat.server.api.RequestParameters" 
    import = "nzilbb.labbcat.server.api.admin.Annotations" 
    import = "java.io.File" 
    import = "javax.json.Json" 
    import = "javax.json.JsonObject" 
    import = "javax.json.JsonWriter" 
    %><%@ include file="../../base.jsp" %><%{
  Annotations handler = new Annotations(new File(getRootDir(), "files"));
  initializeHandler(handler, request, response);
  JsonObject json = null;
  if ("GET".equals(request.getMethod())) {
    json = handler.get(
      request.getPathInfo(),
      (status)->response.setStatus(status));
  } else if ("POST".equals(request.getMethod())) {
    json = handler.post(
      request.getPathInfo(),
      parseParameters(request),
      (status)->response.setStatus(status));
  } else if ("DELETE".equals(request.getMethod())) {
    json = handler.delete(
      request.getPathInfo(),
      (status)->response.setStatus(status));
  } else if ("OPTIONS".equals(request.getMethod())) {
    response.addHeader("Allow", "OPTIONS, GET, POST, DELETE");
  } else {
    response.setStatus(HttpServletResponse.SC_METHOD_NOT_ALLOWED);
  }
  if (json != null) {
    JsonWriter writer = Json.createWriter(response.getWriter());
    writer.writeObject(json);   
    writer.close();
  }
}%>
