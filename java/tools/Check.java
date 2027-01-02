import org.mozilla.javascript.*;
import java.nio.file.*;

class Check {
  public static void main(String[] args) throws Exception {
    try (Context c = Context.enter()) {
      c.setLanguageVersion(Context.VERSION_ECMASCRIPT);
      c.setInterpretedMode(true);
      var s = c.initSafeStandardObjects();
      c.evaluateString(s,"var console={warn:function(x){throw Error(x)}};","boot",1,null);
      c.evaluateString(s,Files.readString(Path.of("build/check.js")),"check.js",1,null);
      String result = c.evaluateString(s,"Magna.check()","run",1,null).toString();
      System.out.println(result);
      if (!result.equals("{\"n\":1566,\"errors\":[]}")) throw new AssertionError(result);
    }
  }
}
