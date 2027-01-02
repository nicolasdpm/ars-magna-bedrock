package arsmagna;

import com.google.gson.JsonObject;
import net.minecraft.core.particles.*;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.world.phys.Vec3;
import org.joml.Vector3f;

final class Visuals {
  static void spark(ServerLevel l, String kind, Vec3 v) {
    var particle =
        switch (kind) {
          case "heart" -> ParticleTypes.HEART;
          case "leaf" -> ParticleTypes.HAPPY_VILLAGER;
          case "flame" -> ParticleTypes.FLAME;
          case "crit" -> ParticleTypes.CRIT;
          case "drop" -> ParticleTypes.SPLASH;
          case "smoke" -> ParticleTypes.SMOKE;
          case "note" -> ParticleTypes.NOTE;
          case "soul" -> ParticleTypes.SOUL_FIRE_FLAME;
          case "snow" -> ParticleTypes.SNOWFLAKE;
          case "star" -> ParticleTypes.END_ROD;
          case "dust" -> ParticleTypes.WAX_ON;
          default -> ParticleTypes.ENCHANT;
        };
    l.sendParticles(particle, v.x, v.y, v.z, 3, .12, .15, .12, .02);
  }

  static DustParticleOptions color(JsonObject data, String suffix) {
    return new DustParticleOptions(
        new Vector3f(
            data.get("r" + suffix).getAsFloat(),
            data.get("g" + suffix).getAsFloat(),
            data.get("b" + suffix).getAsFloat()),
        1.15f);
  }

  static void sigil(ServerLevel l, String name, Vec3 v, JsonObject d) {
    var a = color(d, "");
    var b = color(d, "2");
    int arms = d.get("arms").getAsInt();
    double r = d.get("radius").getAsDouble() * .47, h = d.get("height").getAsDouble() * .4;
    double spin = Math.toRadians(d.get("spin").getAsDouble());
    int form = Math.floorMod(name.hashCode(), 5);
    for (int i = 0; i < 40; i++) {
      double t = i * Math.PI / 20, theta = t + spin, wave = Math.sin(arms * t);
      double radius =
          r
              * switch (form) {
                case 0 -> .68 + .32 * wave;
                case 1 -> i / 40d;
                case 2 -> i % 2 == 0 ? .58 : 1;
                case 3 -> .6 + .4 * Math.abs(wave);
                default -> 1;
              };
      double y = form == 1 ? h * i / 40 : form == 4 ? h * (1 + wave) * .5 : .08;
      l.sendParticles(
          i % 2 == 0 ? a : b,
          v.x + Math.cos(theta) * radius,
          v.y + y,
          v.z + Math.sin(theta) * radius,
          1,
          0,
          0,
          0,
          0);
    }
    spark(l, "star", v);
  }
}
