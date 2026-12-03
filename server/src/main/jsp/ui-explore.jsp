<%@ page trimDirectiveWhitespaces="true" 
%><%@ page import = "java.io.File" 
%><%@ page import = "java.io.FileInputStream" 
%><%@ page import = "nzilbb.util.IO" 
%><%
// load index.html from user-interface
ServletContext context = request.getSession().getServletContext();
String userInterfacePath = "explore/user-interface/en";
File userInterface = new File(context.getRealPath("/"+userInterfacePath));
File index = new File(userInterface, "index.html");
String html = IO.InputStreamToString(new FileInputStream(index))
  .replace("<base href=\"/en/\">",
           "<base href=\"../../\">")
  .replaceAll("href=\"",
              "href=\""+session.getAttribute("baseUrl")+"/explore/user-interface/en/")
  .replaceAll("src=\"",
              "src=\""+session.getAttribute("baseUrl")+"/explore/user-interface/en/");
%><%=html%>
