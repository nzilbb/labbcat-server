<%@ page trimDirectiveWhitespaces="true" 
%><%@ page import = "java.io.File" 
%><%@ page import = "java.io.FileInputStream" 
%><%@ page import = "nzilbb.util.IO" 
%><%
// Include the stylesheets and javascripts required for the UI app
ServletContext context = request.getSession().getServletContext();
String userInterfacePath = "explore/user-interface/en";
File userInterface = new File(context.getRealPath("/"+userInterfacePath));

// load index.html
File index = new File(userInterface, "index.html");
String html = IO.InputStreamToString(new FileInputStream(index))
  .replace("<base href=\"/en/\">",
           "<base href=\"../../\">")
  .replaceAll("href=\"",
              "href=\""+session.getAttribute("baseUrl")+"/explore/user-interface/en/")
  .replaceAll("src=\"",
              "src=\""+session.getAttribute("baseUrl")+"/explore/user-interface/en/");
%><%=html%>
