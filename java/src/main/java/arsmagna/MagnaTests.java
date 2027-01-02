package arsmagna;

import static arsmagna.Magna.*;

import com.google.gson.*;
import net.minecraft.core.BlockPos;
import net.minecraft.gametest.framework.*;
import net.minecraft.nbt.CompoundTag;
import net.minecraft.world.effect.MobEffects;
import net.minecraft.world.level.block.Blocks;
import net.minecraft.world.phys.Vec3;
import net.neoforged.neoforge.common.util.FakePlayerFactory;
import net.neoforged.neoforge.gametest.*;

@GameTestHolder(Magna.ID)
@PrefixGameTestTemplate(false)
public class MagnaTests {
  @GameTest(template = "room", timeoutTicks = 300)
  public static void castAndSave(GameTestHelper h) {
    var l = h.getLevel();
    var p = FakePlayerFactory.getMinecraft(l);
    p.setPos(Vec3.atBottomCenterOf(h.absolutePos(new BlockPos(2, 1, 2))));
    int initial = engine.warnings;
    for (var id : REG.keySet())
      h.assertTrue(
          l.getRecipeManager().byKey(WorldPort.id("ars_magna:" + id)).isPresent(), "Recipe " + id);
    var w = engine.bind(p);
    h.assertTrue((boolean) engine.action(p, "select", "BCE"), "selection");
    h.assertTrue((boolean) engine.action(p, "cast", null), "cast");
    h.assertTrue(p.hasEffect(MobEffects.SLOW_FALLING), "BCE slow falling");
    h.assertTrue(p.getDeltaMovement().y > 0, "BCE upward");
    h.assertTrue(!(boolean) engine.action(p, "cast", null), "cooldown");
    engine.action(p, "favorite", null);
    engine.action(p, "slot", 0);
    engine.save(p, true);
    var status = JsonParser.parseString(engine.status(p)).getAsJsonObject();
    h.assertTrue(
        status.get("count").getAsInt() == 1 && status.get("mana").getAsInt() < 100, "persistence");
    h.assertTrue(
        status.getAsJsonArray("fav").size() == 1
            && status.getAsJsonArray("slots").get(0).getAsString().equals("IV:BCE"),
        "slots");
    h.assertTrue(!(boolean) engine.action(p, "cast", null), "saved cooldown");
    engine.action(p, "select", "BBB");
    engine.action(p, "cast", null);
    engine.tick(engine.now + 1);
    h.assertTrue(
        Events.fire(p, null, "hurt", null, null, p.position(), "", 8, "fall") < 0, "BBB sanctuary");
    engine.save(p, true);
    h.assertTrue(engine.warnings == initial, "Rhino warning");
    h.succeed();
  }

  @GameTest(template = "room")
  public static void blocks(GameTestHelper h) {
    var l = h.getLevel();
    var pos = h.absolutePos(new BlockPos(1, 1, 1));
    var changes = new TransientBlocks();
    l.setBlockAndUpdate(pos, Blocks.GLASS.defaultBlockState());
    changes.add(l, pos, Blocks.WATER.defaultBlockState(), 0);
    var copy =
        TransientBlocks.read(
            changes.save(new CompoundTag(), l.registryAccess()), l.registryAccess());
    copy.tick(l);
    h.assertTrue(l.getBlockState(pos).is(Blocks.WATER), "restore after reload");
    l.setBlockAndUpdate(pos, Blocks.GOLD_BLOCK.defaultBlockState());
    changes.tick(l);
    h.assertTrue(l.getBlockState(pos).is(Blocks.GOLD_BLOCK), "preserve player edits");
    var snow = Blocks.SNOW.defaultBlockState();
    l.setBlockAndUpdate(pos, snow);
    changes.add(l, pos, Blocks.AIR.defaultBlockState(), 0);
    var deeper = snow.setValue(net.minecraft.world.level.block.SnowLayerBlock.LAYERS, 3);
    l.setBlockAndUpdate(pos, deeper);
    changes.tick(l);
    h.assertTrue(l.getBlockState(pos) == deeper, "preserve edits to the same block type");
    h.succeed();
  }

  @GameTest(template = "room", batch = "equipment")
  public static void equipment(GameTestHelper h) {
    var l = h.getLevel();
    var p =
        FakePlayerFactory.get(
            l, new com.mojang.authlib.GameProfile(java.util.UUID.randomUUID(), "Artifex"));
    p.setPos(Vec3.atBottomCenterOf(h.absolutePos(new BlockPos(2, 1, 2))));

    p.setShiftKeyDown(true);
    p.setItemInHand(
        net.minecraft.world.InteractionHand.OFF_HAND,
        new net.minecraft.world.item.ItemStack(net.minecraft.world.item.Items.RAW_IRON, 2));
    Gear.use(p, "transmutation_chalice");
    h.assertTrue(
        p.getOffhandItem().getCount() == 1
            && p.getInventory().countItem(net.minecraft.world.item.Items.IRON_INGOT) == 1,
        "transmutation");
    h.assertTrue(
        JsonParser.parseString(engine.status(p)).getAsJsonObject().get("mana").getAsInt() == 90,
        "transmutation cost");
    var rules = Rules.get(p.server);
    var restored =
        Rules.read(rules.save(new CompoundTag(), l.registryAccess()), l.registryAccess());
    h.assertTrue(restored.json().equals(rules.json()), "rule persistence");
    p.setItemSlot(
        net.minecraft.world.entity.EquipmentSlot.CHEST, REG.get("levitation_cloak").toStack());
    Gear.armor(p, 10);
    h.assertTrue(p.mayFly(), "cloak");
    engine.save(p, true);
    h.succeed();
  }

  @GameTest(template = "room", timeoutTicks = 2000, batch = "catalog")
  public static void catalog(GameTestHelper h) {
    var l = h.getLevel();
    var p =
        FakePlayerFactory.get(
            l, new com.mojang.authlib.GameProfile(java.util.UUID.randomUUID(), "Magus"));
    var pos = Vec3.atBottomCenterOf(h.absolutePos(new BlockPos(2, 1, 2)));
    int initial = engine.warnings;
    var ids = new java.util.LinkedHashSet<String>();
    try (var r =
        new java.io.InputStreamReader(
            MagnaTests.class.getResourceAsStream("/codex.json"),
            java.nio.charset.StandardCharsets.UTF_8)) {
      for (var elem : JsonParser.parseReader(r).getAsJsonArray()) {
        var line = elem.getAsJsonArray();
        ids.add(line.get(0).getAsString());
        ids.add(line.get(10).getAsString());
      }
    } catch (java.io.IOException e) {
      throw new RuntimeException(e);
    }
    h.assertTrue(ids.size() == 1566, "catalog cardinality");
    var it = ids.iterator();
    h.onEachTick(
        () -> {
          for (int i = 0; i < 8 && it.hasNext(); i++) {
            String id = it.next();
            p.setPos(pos);
            p.setHealth(18);
            p.setDeltaMovement(Vec3.ZERO);
            p.getFoodData().setFoodLevel(16);
            p.getPersistentData().remove("ars_magna:book");
            h.assertTrue((boolean) engine.action(p, "select", id), "select " + id);
            h.assertTrue((boolean) engine.action(p, "cast", null), "cast " + id);
            engine.save(p, true);
          }
          if (!it.hasNext()) {
            h.assertTrue(initial == engine.warnings, "unexpected Arcana warnings");
            LOG.info("Catalog • {} spells invoked", ids.size());
            h.succeed();
          }
        });
  }
}
