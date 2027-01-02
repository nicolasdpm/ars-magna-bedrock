package arsmagna;

import java.util.Map;
import net.minecraft.core.HolderLookup;
import net.minecraft.nbt.CompoundTag;
import net.minecraft.server.MinecraftServer;
import net.minecraft.world.level.saveddata.SavedData;

final class Rules extends SavedData {
  static final String[] DIFFICULTY = {"scholasticus", "novitius", "magister", "asceta"};
  static final String[] MANA = {"fluxus_naturalis", "contemplatio", "lapis_tantum", "infinitus"};
  int difficulty, mode;
  boolean terrain = true;

  static Rules get(MinecraftServer s) {
    return s.overworld()
        .getDataStorage()
        .computeIfAbsent(new Factory<>(Rules::new, Rules::read), "ars_magna_rules");
  }

  static Rules read(CompoundTag t, HolderLookup.Provider lookup) {
    var r = new Rules();
    r.difficulty = t.getInt("difficulty") & 3;
    r.mode = t.getInt("mode") & 3;
    r.terrain = t.getBoolean("terrain");
    return r;
  }

  public CompoundTag save(CompoundTag t, HolderLookup.Provider lookup) {
    t.putInt("difficulty", difficulty);
    t.putInt("mode", mode);
    t.putBoolean("terrain", terrain);
    return t;
  }

  void next(String option) {
    switch (option) {
      case "difficulty" -> difficulty = (difficulty + 1) % 4;
      case "mana" -> mode = (mode + 1) % 4;
      case "terrain" -> terrain = !terrain;
      default -> throw new IllegalArgumentException(option);
    }
    setDirty();
  }

  String json() {
    return Engine.G.toJson(
        Map.of(
            "difficulty",
            DIFFICULTY[difficulty],
            "manaMode",
            MANA[mode],
            "allowTerrainModification",
            terrain,
            "allowFurnaceAcceleration",
            terrain));
  }
}
