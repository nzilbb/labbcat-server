<%@ page info="Copy elicitation task" isErrorPage="true"
    contentType = "application/json;charset=UTF-8"
    import = "nzilbb.labbcat.server.api.RequestParameters" 
    import = "nzilbb.labbcat.server.api.admin.elicit.task.Copy" 
    import = "javax.json.Json" 
    import = "javax.json.JsonObject" 
    import = "javax.json.JsonWriter" 
%><%@ include file="../../../../base.jsp" %><%{
  Copy handler = new Copy();
  initializeHandler(handler, request, response);
  JsonObject json = null;
  if ("POST".equals(request.getMethod())) {
    json = handler.post(
      parseParameters(request),
      (status)->response.setStatus(status));
  } else if ("OPTIONS".equals(request.getMethod())) {
    response.addHeader("Allow", "OPTIONS, POST");
  } else {
    response.setStatus(HttpServletResponse.SC_METHOD_NOT_ALLOWED);
  }
  if (json != null) {
    JsonWriter writer = Json.createWriter(response.getWriter());
    writer.writeObject(json);   
    writer.close();
  }
}%>
