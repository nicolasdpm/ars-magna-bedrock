package arsmagna;

import static net.minecraft.core.registries.BuiltInRegistries.*;

import com.google.gson.*;
import java.util.*;
import net.minecraft.commands.arguments.EntityAnchorArgument;
import net.minecraft.core.*;
import net.minecraft.core.particles.*;
import net.minecraft.core.registries.*;
import net.minecraft.network.chat.Component;
import net.minecraft.resources.*;
import net.minecraft.server.level.*;
import net.minecraft.sounds.*;
import net.minecraft.tags.*;
import net.minecraft.world.*;
import net.minecraft.world.effect.*;
import net.minecraft.world.entity.*;
import net.minecraft.world.entity.animal.Sheep;
import net.minecraft.world.entity.item.ItemEntity;
import net.minecraft.world.entity.monster.*;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.entity.projectile.*;
import net.minecraft.world.item.*;
import net.minecraft.world.level.*;
import net.minecraft.world.level.block.*;
import net.minecraft.world.level.block.entity.*;
import net.minecraft.world.level.block.state.*;
import net.minecraft.world.level.block.state.properties.*;
import net.minecraft.world.phys.*;

final class WorldPort {
  static final Object ABSENT = new Object();
  ServerPlayer p;
  BlockPos lastPos;
  BlockState before;
  int lastSlot = -1, combo = 0;
  boolean sneaking, swinging;
  String lastHud = "";

  WorldPort(ServerPlayer player) {
    p = player;
  }

  ServerLevel level() {
    return p.serverLevel();
  }

  static ResourceLocation id(String s) {
    ResourceLocation key = ResourceLocation.tryParse(s);
    return key == null ? ResourceLocation.withDefaultNamespace("air") : key;
  }

  static String itemId(ItemStack s) {
    return ITEM.getKey(s.getItem()).toString();
  }

  static String blockId(BlockState b) {
    if (b.isAir()) return "minecraft:air";
    if (b.is(BlockTags.BEDS)) return "minecraft:bed";
    if (b.is(Blocks.WATER_CAULDRON)) return "minecraft:cauldron";
    var key = BLOCK.getKey(b.getBlock());
    return key.getNamespace().equals("minecraft")
        ? "minecraft:" + aliases.getOrDefault(key.getPath(), key.getPath())
        : key.toString();
  }

  static String dim(Level l) {
    return l.dimension().location().toString();
  }

  static Vec3 vec(JsonElement val) {
    var x = val.getAsJsonObject();
    return new Vec3(x.get("x").getAsDouble(), x.get("y").getAsDouble(), x.get("z").getAsDouble());
  }

  static Map<String, Double> loc(Vec3 v) {
    return Map.of("x", v.x, "y", v.y, "z", v.z);
  }

  static String str(JsonArray a, int i) {
    return i >= a.size() || a.get(i).isJsonNull() ? "" : a.get(i).getAsString();
  }

  static int num(JsonArray a, int i) {
    return a.get(i).getAsInt();
  }

  static Map<String, Object> item(ItemStack s) {
    if (s.isEmpty()) return null;
    return Map.of(
        "typeId",
        itemId(s),
        "amount",
        s.getCount(),
        "wear",
        (double) s.getDamageValue() / Math.max(1, s.getMaxDamage()),
        "maxDurability",
        s.getMaxDamage());
  }

  static Map<String, Object> snapshot(Entity e) {
    if (e == null) return null;
    Map<String, Object> m = new HashMap<>();
    var type = ENTITY_TYPE.getKey(e.getType());
    boolean undead = e.getType().is(EntityTypeTags.UNDEAD);
    List<String> families =
        new ArrayList<>(List.of(type.getPath(), type.getPath().replace("_", "")));
    if (e instanceof Enemy) families.add("monster");
    if (undead) families.add("undead");
    if (e instanceof net.minecraft.world.entity.animal.Animal) families.add("animal");
    m.put("id", e.getStringUUID());
    m.put("typeId", type.toString());
    m.put("location", loc(e.position()));
    m.put("typeFamilies", families);
    m.put("isHostile", e instanceof Enemy);
    m.put("isUndead", undead);
    m.put("isPlayer", e instanceof Player);
    m.put("isItem", e instanceof ItemEntity);
    m.put("isTamed", e instanceof TamableAnimal t && t.isTame());
    m.put("onFire", e.isOnFire());
    m.put("onGround", e.onGround());
    m.put("inWater", e.isInWater());
    m.put("sneaking", e.isShiftKeyDown());
    if (e instanceof ItemEntity it) m.put("item", item(it.getItem()));
    if (e instanceof LivingEntity l) {
      m.put("health", Map.of("current", l.getHealth(), "max", l.getMaxHealth()));
      m.put("isBaby", l.isBaby());
    }
    return m;
  }

  Entity get(String uid) {
    if (uid.equals(p.getStringUUID())) return p;
    try {
      return level().getEntity(UUID.fromString(uid));
    } catch (IllegalArgumentException ignored) {
      return null;
    }
  }

  Entity aim(double r) {
    var hit =
        ProjectileUtil.getHitResultOnViewVector(
            p, e -> e != p && e instanceof LivingEntity && e.isPickable() && !e.isSpectator(), r);
    return hit instanceof EntityHitResult h ? h.getEntity() : null;
  }

  BlockPos target(double r) {
    var h = p.pick(r, 1, false);
    return h.getType() == HitResult.Type.BLOCK ? ((BlockHitResult) h).getBlockPos() : null;
  }

  List<Entity> near(Vec3 v, double r) {
    return level()
        .getEntities(
            (Entity) null,
            new AABB(v, v).inflate(r),
            e ->
                e.isAlive()
                    && !e.isSpectator()
                    && (e instanceof LivingEntity || e instanceof ItemEntity)
                    && e.distanceToSqr(v) <= r * r);
  }

  boolean edit(BlockPos pos) {
    var l = level();
    return Rules.get(p.server).terrain
        && l.hasChunkAt(pos)
        && !l.isOutsideBuildHeight(pos)
        && l.getWorldBorder().isWithinBounds(pos)
        && p.mayBuild()
        && l.mayInteract(p, pos)
        && l.getBlockState(pos).getDestroySpeed(l, pos) >= 0;
  }

  Object block(BlockPos pos) {
    if (pos == null || !level().hasChunkAt(pos)) return null;
    var b = level().getBlockState(pos);
    Map<String, Object> m = new HashMap<>();
    m.put("location", loc(Vec3.atLowerCornerOf(pos)));
    m.put("typeId", blockId(b));
    m.put("isPersistent", b.getOptionalValue(BlockStateProperties.PERSISTENT).orElse(false));
    if (b.getBlock() instanceof CropBlock crop)
      m.put("growth", crop.getAge(b) * 7 / crop.getMaxAge());
    else if (b.hasProperty(BlockStateProperties.AGE_3))
      m.put("growth", b.getValue(BlockStateProperties.AGE_3));
    return m;
  }

  static EquipmentSlot slot(String s) {
    return switch (s) {
      case "hand" -> EquipmentSlot.MAINHAND;
      case "off" -> EquipmentSlot.OFFHAND;
      case "head" -> EquipmentSlot.HEAD;
      case "chest" -> EquipmentSlot.CHEST;
      case "legs" -> EquipmentSlot.LEGS;
      default -> EquipmentSlot.FEET;
    };
  }

  static String effect(MobEffectInstance e) {
    return MOB_EFFECT.getKey(e.getEffect().value()).getPath();
  }

  static void give(ServerPlayer p, ItemStack s) {
    if (!p.getInventory().add(s) && !s.isEmpty()) p.drop(s, false);
  }

  static boolean teleport(ServerPlayer p, Vec3 v, String dim) {
    ServerLevel dest =
        dim.isBlank()
            ? p.serverLevel()
            : p.server.getLevel(ResourceKey.create(Registries.DIMENSION, id(dim)));
    if (dest == null
        || !dest.getWorldBorder().isWithinBounds(BlockPos.containing(v))
        || dest.isOutsideBuildHeight(BlockPos.containing(v))) return false;
    if (!dest.noCollision(p, p.getBoundingBox().move(v.subtract(p.position())))) return false;
    p.teleportTo(dest, v.x, v.y, v.z, p.getYRot(), p.getXRot());
    p.fallDistance = 0;
    return true;
  }

  static void boost(Entity e, Vec3 v) {
    e.push(v);
    e.hurtMarked = true;
  }

  Object call(String op, JsonArray a) {
    var l = level();
    var inv = p.getInventory();
    var off = p.getOffhandItem();
    String s = a.size() > 0 && a.get(0).isJsonPrimitive() ? str(a, 0) : "";
    switch (op) {
      case "getDimensionId":
        return dim(l);
      case "getPlayerLocation":
        return loc(p.position());
      case "getPlayerViewDirection":
        return loc(p.getLookAngle());
      case "isSneaking":
        return p.isShiftKeyDown();
      case "isOperator":
        return p.hasPermissions(2);
      case "getTimeOfDay":
        return l.getDayTime() % 24000;
      case "moonPhase":
        return l.getMoonPhase();
      case "dayNumber":
        return l.getDayTime() / 24000;
      case "currentWeather":
        return l.isThundering() ? "Thunder" : l.isRaining() ? "Rain" : "Clear";
      case "setWeather":
        l.setWeatherParameters(
            s.equals("Clear") ? 6000 : 0, 6000, !s.equals("Clear"), s.equals("Thunder"));
        return true;
      case "shiftTimeOfDay":
        l.setDayTime(l.getDayTime() + num(a, 0));
        return true;
      case "setTimeOfDay":
        l.setDayTime(l.getDayTime() / 24000 * 24000 + num(a, 0));
        return true;
      case "setTitle", "setActionBar":
        Magna.note(p, s);
        return true;
      case "sendMessage":
        p.sendSystemMessage(Component.literal(s));
        return true;
      case "playSound":
        l.playSound(
            null,
            p.blockPosition(),
            s.contains("bass")
                ? SoundEvents.NOTE_BLOCK_BASS.value()
                : s.contains("fire") ? SoundEvents.BLAZE_SHOOT : SoundEvents.AMETHYST_BLOCK_CHIME,
            SoundSource.PLAYERS,
            a.size() > 2 ? a.get(2).getAsFloat() : 0.7f,
            a.get(1).getAsFloat());
        return true;
      case "spawnParticle":
        Visuals.sigil(l, s, vec(a.get(1)), a.get(2).getAsJsonObject());
        return true;
      case "spark":
        Visuals.spark(l, s, vec(a.get(1)));
        return true;
      case "aimedBeing", "raycastEntity":
        return snapshot(aim(num(a, 0)));
      case "raycastBlock":
        return block(target(num(a, 0)));
      case "snapshot":
        return snapshot(get(s));
      case "getEntitiesInRadius", "beingsNear":
        return near(vec(a.get(0)), a.get(1).getAsDouble()).stream()
            .limit(128)
            .map(WorldPort::snapshot)
            .toList();
      case "hunger":
        return p.getFoodData().getFoodLevel();
      case "addHunger", "restorePlayerHunger":
        p.getFoodData().setFoodLevel(Math.clamp(p.getFoodData().getFoodLevel() + num(a, 0), 0, 20));
        return true;
      case "level":
        return p.experienceLevel;
      case "addXp":
        p.giveExperiencePoints(num(a, 0));
        return true;
      case "spawnXp":
        ExperienceOrb.award(l, vec(a.get(0)), num(a, 1));
        return true;
      case "getOffhandItem":
        return item(off);
      case "consumeOffhandItem":
        if (off.getCount() < num(a, 0)) return false;
        off.shrink(num(a, 0));
        return true;
      case "replaceOffhandItem":
        if (ITEM.get(id(s)) == Items.AIR) return false;
        p.setItemInHand(InteractionHand.OFF_HAND, new ItemStack(ITEM.get(id(s)), num(a, 1)));
        return true;
      case "held":
        return item(p.getItemBySlot(slot(s)));
      case "mendSlot":
        {
          ItemStack st = p.getItemBySlot(slot(s));
          if (!st.isDamageableItem()) return false;
          st.setDamageValue(Math.clamp(st.getDamageValue() - num(a, 1), 0, st.getMaxDamage() - 1));
          return true;
        }
      case "countItem":
        return ITEM.get(id(s)) == Items.AIR ? 0 : inv.countItem(ITEM.get(id(s)));
      case "takeItem":
        {
          Item i = ITEM.get(id(s));
          int n = num(a, 1);
          if (n < 1 || i == Items.AIR || inv.countItem(i) < n) return false;
          return inv.clearOrCountMatchingItems(x -> x.is(i), n, p.inventoryMenu.getCraftSlots())
              == n;
        }
      case "giveItem":
        if (ITEM.get(id(s)) == Items.AIR) return false;
        give(p, new ItemStack(ITEM.get(id(s)), num(a, 1)));
        return true;
      case "spawnItemDrop":
        {
          Vec3 v = vec(a.get(1));
          return l.addFreshEntity(
              new ItemEntity(
                  l, v.x, v.y, v.z, new ItemStack(ITEM.get(id(s)), a.size() > 2 ? num(a, 2) : 1)));
        }
      case "healPlayer":
        p.heal(a.get(0).getAsFloat());
        return true;
      case "teleportPlayer":
        return teleport(p, vec(a.get(0)), str(a, 1));
      case "clearNegativePlayerEffects":
        return cleanse(p);
      case "launch", "summonTemporaryAlly", "spawnLightning":
        return summon(op, s, a);
    }
    if (a.size() > 0 && a.get(0).isJsonObject())
      return terrain(op, BlockPos.containing(vec(a.get(0))), a);
    Entity e = get(s);
    if (e == null) return op.equals("effectsOf") ? List.of() : false;
    switch (op) {
      case "igniteEntity":
        e.igniteForSeconds(a.get(1).getAsFloat());
        return true;
      case "extinguish":
        e.clearFire();
        return true;
      case "knock":
        boost(e, vec(a.get(1)));
        return true;
      case "clearVelocity":
        e.setDeltaMovement(Vec3.ZERO);
        e.hurtMarked = true;
        return true;
      case "teleportEntity":
        {
          Vec3 v = vec(a.get(1));
          if (e instanceof ServerPlayer pl) return pl.isShiftKeyDown() && teleport(pl, v, "");
          if (!l.hasChunkAt(BlockPos.containing(v))) return false;
          e.teleportTo(v.x, v.y, v.z);
          return true;
        }
      case "lookAt":
        e.lookAt(EntityAnchorArgument.Anchor.EYES, vec(a.get(1)));
        return true;
      case "provoke":
        if (e instanceof Mob m && get(str(a, 1)) instanceof LivingEntity t) m.setTarget(t);
        return true;
      case "tame":
        if (e instanceof TamableAnimal t && !t.isTame()) {
          t.tame(p);
          return true;
        }
        return false;
      case "growUp":
        if (e instanceof AgeableMob m) m.setAge(0);
        return true;
      case "cureVillager":
        if (e instanceof ZombieVillager z) {
          z.convertTo(EntityType.VILLAGER, false);
          return true;
        }
        return false;
      case "shearSheepEntity":
        if (e instanceof Sheep sh && sh.readyForShearing()) {
          sh.shear(SoundSource.PLAYERS);
          return true;
        }
        return false;
      case "removeItemEntity":
        if (e instanceof ItemEntity) {
          e.discard();
          return true;
        }
        return false;
      case "nameFor":
        if (!e.hasCustomName()) {
          e.setCustomName(Component.literal(str(a, 1)));
          e.getPersistentData().putLong("ars_name", l.getGameTime() + num(a, 2));
        }
        return true;
    }
    if (!(e instanceof LivingEntity living)) return op.equals("effectsOf") ? List.of() : false;
    switch (op) {
      case "effectsOf":
        return living.getActiveEffects().stream()
            .map(
                x ->
                    Map.of(
                        "id",
                        effect(x),
                        "seconds",
                        x.getDuration() / 20.0,
                        "level",
                        x.getAmplifier() + 1))
            .toList();
      case "damageEntity":
        return !(living instanceof Player)
            && living.hurt(l.damageSources().indirectMagic(p, p), a.get(1).getAsFloat());
      case "healEntity":
        living.heal(a.get(1).getAsFloat());
        return true;
      case "setHealth":
        living.setHealth(a.get(1).getAsFloat());
        return true;
      case "removeEffect", "addEntityEffect", "applyEffect":
        {
          var fx = MOB_EFFECT.getHolder(id(str(a, 1).replace("fatal_poison", "poison")));
          if (fx.isEmpty()) return false;
          if (op.equals("removeEffect")) return living.removeEffect(fx.get());
          return living.addEffect(new MobEffectInstance(fx.get(), num(a, 2), num(a, 3)));
        }
    }
    throw new IllegalArgumentException(op);
  }

  static int cleanse(ServerPlayer p) {
    int n = 0;
    for (var fx : List.copyOf(p.getActiveEffects()))
      if (fx.getEffect().value().getCategory() == MobEffectCategory.HARMFUL
          && p.removeEffect(fx.getEffect())) n++;
    return n;
  }

  Object summon(String op, String s, JsonArray a) {
    boolean lightning = op.equals("spawnLightning"), shot = op.equals("launch");
    var l = level();
    Vec3 v = vec(a.get(lightning ? 0 : 1));
    Entity e =
        lightning
            ? EntityType.LIGHTNING_BOLT.create(l)
            : ENTITY_TYPE
                .getOptional(id(s.replace("fireworks_rocket", "firework_rocket")))
                .map(t -> t.create(l))
                .orElse(null);
    if (e == null || !l.hasChunkAt(BlockPos.containing(v))) return null;
    e.setPos(v);
    if (shot && e instanceof Projectile q) {
      q.getPersistentData().putBoolean("ars_shot", true);
      q.setOwner(p);
      q.setDeltaMovement(vec(a.get(2)));
      if (q instanceof AbstractArrow ar) ar.pickup = AbstractArrow.Pickup.DISALLOWED;
    } else if (!lightning) {
      e.getPersistentData().putLong("ars_until", l.getGameTime() + num(a, 2));
      if (e instanceof TamableAnimal t) t.tame(p);
      if (e instanceof net.minecraft.world.entity.animal.IronGolem g) g.setPlayerCreated(true);
    }
    if (!l.addFreshEntity(e)) return null;
    return lightning ? true : e.getStringUUID();
  }

  static final Map<String, String> aliases =
      Map.ofEntries(
          Map.entry("beetroots", "beetroot"),
          Map.entry("nether_quartz_ore", "quartz_ore"),
          Map.entry("cobweb", "web"),
          Map.entry("magma_block", "magma"),
          Map.entry("snow_block", "snow"),
          Map.entry("snow", "snow_layer"),
          Map.entry("note_block", "noteblock"),
          Map.entry("oak_door", "wooden_door"),
          Map.entry("oak_trapdoor", "trapdoor"),
          Map.entry("oak_button", "wooden_button"),
          Map.entry("oak_fence_gate", "fence_gate"),
          Map.entry("spawner", "mob_spawner"),
          Map.entry("dead_bush", "deadbush"),
          Map.entry("rooted_dirt", "dirt_with_roots"),
          Map.entry("flowering_azalea_leaves", "azalea_leaves_flowered"));

  static Block resolve(String name) {
    String path = name.replace("minecraft:", "");
    if (path.startsWith("light_block_")) return Blocks.LIGHT;
    for (var entry : aliases.entrySet())
      if (entry.getValue().equals(path)) return BLOCK.get(id(entry.getKey()));
    return BLOCK.getOptional(id(name)).orElse(null);
  }

  Object terrain(String op, BlockPos pos, JsonArray a) {
    var l = level();
    if (op.equals("getBlock")) return block(pos);
    if (op.equals("findBlocks")) {
      int radius = num(a, 1), max = num(a, 3);
      Set<String> ids = new HashSet<>();
      a.get(2).getAsJsonArray().forEach(x -> ids.add(x.getAsString()));
      var found = new ArrayList<Map<String, Double>>();
      for (BlockPos b : BlockPos.withinManhattan(pos, radius, radius, radius)) {
        if (!l.hasChunkAt(b) || b.distSqr(pos) > radius * radius) continue;
        var st = l.getBlockState(b);
        if (!st.isAir() && ids.contains(blockId(st))) found.add(loc(Vec3.atLowerCornerOf(b)));
        if (found.size() >= max) break;
      }
      return found;
    }
    if (!l.hasChunkAt(pos))
      return switch (op) {
        case "containerItems" -> List.of();
        case "blockState" -> ABSENT;
        case "accelerateFurnace" -> Map.of("smelted", 0);
        default -> 0;
      };
    var b = l.getBlockState(pos);
    if (op.equals("lightAt")) return l.getMaxLocalRawBrightness(pos);
    if (op.equals("skyLightAt")) return l.getBrightness(LightLayer.SKY, pos);
    if (op.equals("blockState") || op.equals("setBlockState")) {
      boolean write = op.startsWith("set");
      if (write && !edit(pos)) return false;
      String key =
          switch (str(a, 1)) {
            case "open_bit" -> "open";
            case "moisturized_amount" -> "moisture";
            case "pillar_axis" -> "axis";
            default -> str(a, 1);
          };
      if (key.equals("fill_level") && (b.is(Blocks.CAULDRON) || b.is(Blocks.WATER_CAULDRON))) {
        if (!write) return b.getOptionalValue(BlockStateProperties.LEVEL_CAULDRON).orElse(0) * 2;
        int n = Math.clamp(num(a, 2) / 2, 0, 3);
        return l.setBlockAndUpdate(
            pos,
            n == 0
                ? Blocks.CAULDRON.defaultBlockState()
                : Blocks.WATER_CAULDRON
                    .defaultBlockState()
                    .setValue(BlockStateProperties.LEVEL_CAULDRON, n));
      }
      for (var prop : b.getProperties())
        if (prop.getName().equals(key)) {
          if (!write) {
            Object v = b.getValue(prop);
            return v instanceof Enum<?> ? v.toString() : v;
          }
          return set(l, pos, b, prop, str(a, 2));
        }
      return ABSENT;
    }
    if (op.equals("containerItems") || op.equals("transfer")) {
      if (!(l.getBlockEntity(pos) instanceof Container c)
          || !edit(pos)
          || !c.stillValid(p)
          || !(b.is(Blocks.CHEST) || b.is(Blocks.TRAPPED_CHEST) || b.is(Blocks.BARREL)))
        return op.startsWith("container") ? List.of() : 0;
      if (c instanceof BaseContainerBlockEntity be && !be.canOpen(p))
        return op.startsWith("container") ? List.of() : 0;
      if (op.equals("containerItems")) {
        var contents = new ArrayList<>();
        for (int i = 0; i < c.getContainerSize(); i++)
          if (!c.getItem(i).isEmpty()) contents.add(item(c.getItem(i)));
        return contents;
      }
      int n = num(a, 2);
      return move(
          n > 0 ? p.getInventory() : c,
          n > 0 ? c : p.getInventory(),
          ITEM.get(id(str(a, 1))),
          Math.abs(n));
    }
    if (op.equals("accelerateFurnace")) {
      int count = 0;
      String out = "";
      if (edit(pos) && l.getBlockEntity(pos) instanceof AbstractFurnaceBlockEntity f) {
        int old = f.getItem(2).getCount(), cap = Math.min(8, num(a, 1));
        for (int t = 0; t < cap * 200 && count < cap && !f.getItem(0).isEmpty(); t++) {
          AbstractFurnaceBlockEntity.serverTick(l, pos, l.getBlockState(pos), f);
          count = f.getItem(2).getCount() - old;
          if (!l.getBlockState(pos).getOptionalValue(BlockStateProperties.LIT).orElse(false)) break;
        }
        out = itemId(f.getItem(2));
      }
      return Map.of("smelted", count, "outputId", out);
    }
    if (!edit(pos)) return false;
    if (op.equals("triggerBlockPulse")) {
      if (b.getBlock() instanceof ButtonBlock button) button.press(b, l, pos, p);
      else if (b.getBlock() instanceof LeverBlock lever) lever.pull(b, l, pos, p);
      else if (b.getBlock() instanceof BellBlock bell)
        return bell.attemptToRing(l, pos, p.getDirection());
      else if (b.is(Blocks.NOTE_BLOCK)) l.blockEvent(pos, b.getBlock(), 0, 0);
      else l.updateNeighborsAt(pos, b.getBlock());
      return true;
    }
    if (op.equals("registerTempBlock")) {
      if (pos.equals(lastPos) && before != null)
        TransientBlocks.in(l).add(l, pos, before, num(a, 3));
      before = null;
      return true;
    }
    if (b.hasBlockEntity() || b.is(BlockTags.BEDS) || b.is(Blocks.END_PORTAL_FRAME)) return false;
    if (op.equals("setBlockType")) {
      String name = str(a, 1);
      var target = resolve(name);
      if (target == null
          || target.defaultBlockState().hasBlockEntity()
              && target != Blocks.CAMPFIRE
              && target != Blocks.SOUL_CAMPFIRE) return false;
      lastPos = pos;
      before = b;
      return l.setBlockAndUpdate(pos, target.defaultBlockState());
    }
    if (op.equals("setBlockGrowth")) {
      int n = num(a, 2);
      if (b.getBlock() instanceof CropBlock crop)
        return l.setBlockAndUpdate(
            pos, crop.getStateForAge(Math.clamp(n * crop.getMaxAge() / 7, 0, crop.getMaxAge())));
      return b.hasProperty(BlockStateProperties.AGE_3)
          && l.setBlockAndUpdate(pos, b.setValue(BlockStateProperties.AGE_3, Math.clamp(n, 0, 3)));
    }
    if (op.equals("breakBlockWithDrop")) {
      var smelt = ITEM.getOptional(id(str(a, 1).isEmpty() ? "air" : str(a, 1))).orElse(Items.AIR);
      if (smelt == Items.AIR) return l.destroyBlock(pos, true, p);
      if (!l.destroyBlock(pos, false, p)) return false;
      Block.popResource(l, pos, new ItemStack(smelt));
      return true;
    }
    throw new IllegalArgumentException(op);
  }

  static <T extends Comparable<T>> boolean set(
      ServerLevel l, BlockPos pos, BlockState st, Property<T> prop, String value) {
    return prop.getValue(value)
        .map(v -> l.setBlockAndUpdate(pos, st.setValue(prop, v)))
        .orElse(false);
  }

  static int move(Container from, Container to, Item kind, int limit) {
    int moved = 0;
    for (int i = 0;
        i
                < (from instanceof net.minecraft.world.entity.player.Inventory
                    ? 36
                    : from.getContainerSize())
            && moved < limit;
        i++) {
      ItemStack src = from.getItem(i);
      if (src.isEmpty() || !src.is(kind)) continue;
      for (int j = 0;
          j
                  < (to instanceof net.minecraft.world.entity.player.Inventory
                      ? 36
                      : to.getContainerSize())
              && !src.isEmpty()
              && moved < limit;
          j++) {
        var dst = to.getItem(j);
        if (!to.canPlaceItem(j, src)
            || !dst.isEmpty() && !ItemStack.isSameItemSameComponents(src, dst)) continue;
        int n =
            Math.min(
                Math.min(limit - moved, src.getCount()), src.getMaxStackSize() - dst.getCount());
        if (n <= 0) continue;
        if (dst.isEmpty()) to.setItem(j, src.split(n));
        else {
          dst.grow(n);
          src.shrink(n);
        }
        moved += n;
      }
    }
    if (moved > 0) {
      from.setChanged();
      to.setChanged();
    }
    return moved;
  }
}
