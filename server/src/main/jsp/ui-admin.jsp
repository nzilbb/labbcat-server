<%@ page trimDirectiveWhitespaces="true" 
%><%@ page import = "java.io.File" 
%><%@ page import = "java.io.FileInputStream" 
%><%@ page import = "java.sql.Connection" 
%><%@ page import = "nzilbb.labbcat.server.api.APIRequestHandler" 
%><%@ page import = "nzilbb.util.IO" 
%><%@ include file="base.jsp" %><%
APIRequestHandler handler = new APIRequestHandler();
initializeHandler(handler, request, response);
if (handler.getContext().getServletContextAttribute("auth") == null) { // no auth info
  try (Connection db = handler.newConnection()) { // sort out auth info    
    handler.getContext().isUserInRole("admin", db);
  } // close db
} 
if (!Boolean.TRUE.equals(handler.getContext().getSessionAttribute("group_admin"))) {
  // no admin permission
  if (request.getRemoteUser() == null) { // not logged in yet
    response.setStatus(HttpServletResponse.SC_UNAUTHORIZED);
  } else { // logged in but not allowed
    response.setStatus(HttpServletResponse.SC_FORBIDDEN);
  }
  return;
}
// load index.html from user-interface
String userInterfacePath = "admin/user-interface/en";
File userInterface = new File(handler.getContext().getRealPath("/"+userInterfacePath));
File index = new File(userInterface, "index.html");
String html = IO.InputStreamToString(new FileInputStream(index))
  .replace("<base href=\"/en/\">",
           "<base href=\"../../\">")
  .replaceAll("href=\"",
              "href=\""+session.getAttribute("baseUrl")+"/admin/user-interface/en/")
  .replaceAll("src=\"",
              "src=\""+session.getAttribute("baseUrl")+"/admin/user-interface/en/");
%><%=html%>
