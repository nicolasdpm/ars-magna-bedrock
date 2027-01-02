package arsmagna;

import com.google.gson.*;
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.util.*;
import net.minecraft.server.level.ServerPlayer;
import org.mozilla.javascript.*;

final class Engine {
  static final Gson G = new GsonBuilder().serializeNulls().disableHtmlEscaping().create();
  final Map<String, WorldPort> sessions = new HashMap<>();
  private final Scriptable scope, api;
  private final Function dispatch;
  boolean busy;
  long now;
  int live;
  int warnings;

  private static Context enter() {
    Context c = Context.enter();
    c.setLanguageVersion(Context.VERSION_ECMASCRIPT);
    c.setInterpretedMode(true);
    return c;
  }

  Engine() {
    try (Context c = enter();
        Reader r =
            new InputStreamReader(
                Objects.requireNonNull(Engine.class.getResourceAsStream("/magna.js")),
                StandardCharsets.UTF_8)) {
      scope = c.initSafeStandardObjects();
      scope.put(
          "worldCall",
          scope,
          new BaseFunction() {
            @Override
            public Object call(Context cx, Scriptable sc, Scriptable that, Object[] a) {
              String op = Context.toString(a[1]);
              if (op.equals("warn")) {
                warnings++;
                Magna.LOG.warn("Arcana {}", Context.toString(a[2]));
                return "";
              }
              WorldPort port = sessions.get(Context.toString(a[0]));
              if (port == null) return "null";
              Object result =
                  port.call(op, JsonParser.parseString(Context.toString(a[2])).getAsJsonArray());
              return result == WorldPort.ABSENT ? "" : G.toJson(result);
            }
          });
      c.evaluateString(
          scope,
          "var console={warn:function(){worldCall('','warn',Array.prototype.join.call(arguments,'"
              + " '))}};",
          "boot",
          1,
          null);
      c.evaluateReader(scope, r, "magna.js", 1, null);
      api = (Scriptable) scope.get("Magna", scope);
      dispatch = (Function) api.get("dispatch", api);
    } catch (IOException ex) {
      throw new UncheckedIOException(ex);
    }
  }

  Object run(String uid, String op, String raw) {
    if (busy) throw new IllegalStateException("recursive call " + op);
    busy = true;
    try (Context cx = enter()) {
      return dispatch.call(cx, scope, api, new Object[] {uid, op, raw, (double) now});
    } finally {
      busy = false;
    }
  }

  void tick(long t) {
    now = t;
    if (!sessions.isEmpty()) live = ((Number) run("", "tick", "")).intValue();
  }

  WorldPort bind(ServerPlayer p) {
    String uid = p.getStringUUID();
    WorldPort port = sessions.get(uid);
    if (port == null) {
      port = new WorldPort(p);
      sessions.put(uid, port);
      String raw = p.getPersistentData().getString("ars_magna:book");
      try {
        run(uid, "init", raw);
      } catch (RuntimeException e) {
        sessions.remove(uid);
        throw e;
      }
    }
    port.p = p;
    return port;
  }

  Object action(ServerPlayer p, String op, Object value) {
    bind(p);
    Object result = run(p.getStringUUID(), op, G.toJson(value));
    if (op.equals("cast")) live = ((Number) run("", "live", "")).intValue();
    return result;
  }

  void save(ServerPlayer p, boolean close) {
    String uid = p.getStringUUID();
    if (!sessions.containsKey(uid)) return;
    if (close) run(uid, "clear", "");
    p.getPersistentData().putString("ars_magna:book", run(uid, "save", "").toString());
    if (close) {
      run(uid, "drop", "");
      sessions.remove(uid);
    }
  }

  boolean spend(ServerPlayer p, int v) {
    if ((boolean) action(p, "spend", v)) return true;
    Magna.note(p, "§cMana insuficiente • custo " + v);
    return false;
  }

  String status(ServerPlayer p) {
    return action(p, "status", null).toString();
  }
}
