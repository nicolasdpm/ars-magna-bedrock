package arsmagna;

import static arsmagna.Magna.*;
import static arsmagna.WorldPort.*;

import java.util.*;
import net.minecraft.server.level.*;
import net.minecraft.world.damagesource.DamageSource;
import net.minecraft.world.entity.*;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.level.*;
import net.minecraft.world.phys.*;
import net.neoforged.bus.api.*;
import net.neoforged.neoforge.event.entity.*;
import net.neoforged.neoforge.event.entity.item.ItemTossEvent;
import net.neoforged.neoforge.event.entity.living.*;
import net.neoforged.neoforge.event.entity.player.*;
import net.neoforged.neoforge.event.level.*;
import net.neoforged.neoforge.event.tick.EntityTickEvent;

public final class Events {
  static boolean ready() {
    return engine != null && !engine.busy && !engine.sessions.isEmpty();
  }

  static float fire(
      Entity owner,
      Level area,
      String type,
      Entity target,
      Entity by,
      Vec3 pos,
      String what,
      float n,
      String kind) {
    if ((area == null ? !(owner instanceof ServerPlayer) : !(area instanceof ServerLevel))
        || !ready()) return n;
    if (engine.live == 0 && !type.equals("hurt")) return n;
    String uid = owner == null ? "" : owner.getStringUUID();
    var ev = new HashMap<String, Object>();
    ev.put("at", loc(pos));
    ev.put("e", snapshot(target));
    ev.put("by", snapshot(by));
    ev.put("n", n);
    ev.put("type", what);
    ev.put("kind", kind);
    var input = Map.of("type", type, "ev", ev, "dim", area == null ? "" : dim(area), "except", uid);
    return ((Number) engine.run(uid, "event", Engine.G.toJson(input))).floatValue();
  }

  static void simple(Entity p, String event) {
    fire(p, null, event, null, null, p.position(), "", 0, "");
  }

  static String kind(DamageSource d) {
    return switch (d.getMsgId()) {
      case "mob", "player" -> "entityAttack";
      case "arrow", "trident" -> "projectile";
      case "inFire", "onFire" -> "fire";
      case "lightningBolt" -> "lightning";
      default -> d.getMsgId();
    };
  }

  static void observe(WorldPort w) {
    var p = w.p;
    if (p.isShiftKeyDown() != w.sneaking) {
      w.sneaking = p.isShiftKeyDown();
      simple(p, w.sneaking ? "sneak" : "stand");
    }
    if (p.swinging && !w.swinging) simple(p, "swing");
    w.swinging = p.swinging;
    if (p.getInventory().selected != w.lastSlot) {
      w.lastSlot = p.getInventory().selected;
      fire(p, null, "slot", null, null, p.position(), itemId(p.getMainHandItem()), w.lastSlot, "");
    }
  }

  @SubscribeEvent
  public void attack(LivingIncomingDamageEvent e) {
    if (e.getEntity().level().isClientSide || !ready()) return;
    var v = e.getEntity();
    var a = e.getSource().getEntity();
    String k = kind(e.getSource());
    float n = e.getAmount();
    if (v instanceof ServerPlayer pl) {
      if (e.getSource().getDirectEntity()
              instanceof net.minecraft.world.entity.projectile.Projectile q
          && q.getPersistentData().getBoolean("ars_shot")) {
        e.setCanceled(true);
        return;
      }
      if (name(pl.getItemBySlot(EquipmentSlot.CHEST)).equals("levitation_cloak")) {
        if (k.equals("fall")) {
          e.setCanceled(true);
          return;
        }
        if (k.equals("projectile")) n *= .35f;
      } else if (k.equals("fall")
          && name(pl.getItemBySlot(EquipmentSlot.FEET)).equals("boots_of_quintessence")) n -= 9;
    }
    if (a != v) n = fire(a, null, "strike", v, null, v.position(), "", n, k);
    if (n > 0)
      n = fire(v, null, "hurt", a, null, a == null ? v.position() : a.position(), "", n, k);
    if (n <= 0) e.setCanceled(true);
    else if (n != e.getAmount()) e.setAmount(n);
  }

  @SubscribeEvent
  public void wound(LivingDamageEvent.Post e) {
    var v = e.getEntity();
    var a = e.getSource().getEntity();
    fire(v, v.level(), "wound", v, a, v.position(), "", e.getNewDamage(), kind(e.getSource()));
    if (ready()
        && a instanceof ServerPlayer p
        && e.getSource().getMsgId().equals("player")
        && e.getNewDamage() > 0) Gear.hit(p, v);
  }

  @SubscribeEvent
  public void death(LivingDeathEvent e) {
    var v = e.getEntity();
    var a = e.getSource().getEntity();
    fire(a, null, "kill", v, a, v.position(), "", 0, kind(e.getSource()));
    fire(v, v.level(), "die", v, a, v.position(), "", 0, kind(e.getSource()));
    if (v instanceof ServerPlayer p && ready()) engine.action(p, "clear", null);
  }

  @SubscribeEvent
  public void mend(LivingHealEvent e) {
    float n =
        fire(
            e.getEntity(),
            null,
            "mend",
            null,
            null,
            e.getEntity().position(),
            "",
            e.getAmount(),
            "Regeneration");
    if (n <= 0) e.setCanceled(true);
    else e.setAmount(n);
  }

  @SubscribeEvent
  public void apply(MobEffectEvent.Applicable e) {
    if (!(e.getEntity() instanceof ServerPlayer p)) return;
    var fx = e.getEffectInstance();
    if (fire(
            p,
            null,
            "effect",
            null,
            null,
            p.position(),
            WorldPort.effect(fx),
            fx.getDuration() / 20f,
            "")
        < 0) e.setResult(MobEffectEvent.Applicable.Result.DO_NOT_APPLY);
  }

  @SubscribeEvent
  public void explosion(ExplosionEvent.Detonate e) {
    var ex = e.getExplosion();
    if (fire(
            null,
            e.getLevel(),
            "boom",
            ex.getDirectSourceEntity(),
            null,
            ex.center(),
            "",
            e.getAffectedBlocks().size(),
            "")
        < 0) e.getAffectedBlocks().clear();
  }

  @SubscribeEvent
  public void spawn(EntityJoinLevelEvent e) {
    if (e.getLevel() instanceof ServerLevel
        && e.getEntity() instanceof LivingEntity v
        && !e.loadedFromDisk()) fire(null, e.getLevel(), "spawn", v, null, v.position(), "", 0, "");
  }

  @SubscribeEvent
  public void expire(EntityTickEvent.Post e) {
    var v = e.getEntity();
    if (v.level().isClientSide || v.tickCount % 10 != 0 || !(v instanceof LivingEntity)) return;
    var tag = v.getPersistentData();
    long t = v.level().getGameTime();
    if (tag.contains("ars_until") && tag.getLong("ars_until") <= t) v.discard();
    if (tag.contains("ars_name") && tag.getLong("ars_name") <= t) {
      v.setCustomName(null);
      tag.remove("ars_name");
    }
  }

  @SubscribeEvent
  public void mine(BlockEvent.BreakEvent e) {
    if (!(e.getPlayer() instanceof ServerPlayer p) || !ready()) return;
    var pos = e.getPos().immutable();
    var l = p.serverLevel();
    String type = blockId(e.getState()), tool = name(p.getMainHandItem());
    boolean auto =
        !p.isShiftKeyDown()
            && !p.isCreative()
            && (tool.equals("sylvan_hatchet") && type.endsWith("_log")
                || tool.equals("philosopher_pickaxe") && type.endsWith("_ore"));
    if (!auto && engine.live == 0) return;
    p.server.tell(
        new net.minecraft.server.TickTask(
            p.server.getTickCount(),
            () -> {
              if (!ready()
                  || p.isRemoved()
                  || p.level() != l
                  || l.getBlockState(pos).is(e.getState().getBlock())) return;
              var at = Vec3.atLowerCornerOf(pos);
              fire(p, null, "mine", null, null, at, type, 0, "");
              if (auto)
                engine.action(
                    p,
                    tool.startsWith("sylvan") ? "tree" : "vein",
                    Map.of("at", loc(at), "type", type));
            }));
  }

  @SubscribeEvent
  public void place(BlockEvent.EntityPlaceEvent e) {
    fire(
        e.getEntity(),
        null,
        "place",
        null,
        null,
        Vec3.atLowerCornerOf(e.getPos()),
        blockId(e.getPlacedBlock()),
        0,
        "");
  }

  @SubscribeEvent
  public void jump(LivingEvent.LivingJumpEvent e) {
    simple(e.getEntity(), "jump");
  }

  @SubscribeEvent
  public void shot(ProjectileImpactEvent e) {
    var h = e.getRayTraceResult();
    var v = h instanceof EntityHitResult x ? x.getEntity() : null;
    fire(
        e.getProjectile().getOwner(),
        null,
        "shot",
        v,
        null,
        h.getLocation(),
        h instanceof BlockHitResult b
            ? blockId(e.getProjectile().level().getBlockState(b.getBlockPos()))
            : "",
        0,
        "");
  }

  static void stack(Entity p, String type, ItemStack s) {
    fire(p, null, type, null, null, p.position(), itemId(s), s.getCount(), "");
  }

  @SubscribeEvent
  public void eat(LivingEntityUseItemEvent.Finish e) {
    stack(e.getEntity(), "eat", e.getItem());
  }

  @SubscribeEvent
  public void pick(ItemEntityPickupEvent.Post e) {
    stack(e.getPlayer(), "pick", e.getOriginalStack());
  }

  @SubscribeEvent
  public void drop(ItemTossEvent e) {
    var it = e.getEntity();
    fire(
        e.getPlayer(),
        null,
        "drop",
        it,
        null,
        it.position(),
        itemId(it.getItem()),
        it.getItem().getCount(),
        "");
  }

  @SubscribeEvent
  public void craft(PlayerEvent.ItemCraftedEvent e) {
    stack(e.getEntity(), "craft", e.getCrafting());
  }

  static void block(PlayerInteractEvent e, String op) {
    if (e.getEntity() instanceof ServerPlayer p)
      fire(
          p,
          null,
          op,
          null,
          null,
          Vec3.atLowerCornerOf(e.getPos()),
          blockId(p.level().getBlockState(e.getPos())),
          0,
          "");
  }

  @SubscribeEvent
  public void touch(PlayerInteractEvent.RightClickBlock e) {
    block(e, "touch");
  }

  @SubscribeEvent
  public void tap(PlayerInteractEvent.LeftClickBlock e) {
    if (e.getAction() == PlayerInteractEvent.LeftClickBlock.Action.START) block(e, "tap");
  }

  @SubscribeEvent
  public void meet(PlayerInteractEvent.EntityInteract e) {
    fire(e.getEntity(), null, "meet", e.getTarget(), null, e.getTarget().position(), "", 0, "");
  }
}
