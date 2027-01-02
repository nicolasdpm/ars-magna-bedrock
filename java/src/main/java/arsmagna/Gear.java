package arsmagna;

import static arsmagna.Magna.*;
import static arsmagna.WorldPort.*;

import java.util.*;
import net.minecraft.core.*;
import net.minecraft.nbt.CompoundTag;
import net.minecraft.resources.ResourceLocation;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.sounds.*;
import net.minecraft.tags.EntityTypeTags;
import net.minecraft.world.effect.*;
import net.minecraft.world.entity.*;
import net.minecraft.world.entity.ai.attributes.AttributeModifier;
import net.minecraft.world.entity.item.ItemEntity;
import net.minecraft.world.entity.monster.Enemy;
import net.minecraft.world.level.block.Blocks;
import net.minecraft.world.phys.Vec3;
import net.neoforged.neoforge.common.NeoForgeMod;

final class Gear {
  static final ResourceLocation FLIGHT = ResourceLocation.fromNamespaceAndPath(ID, "cloak");

  static void use(ServerPlayer p, String n) {
    var w = engine.bind(p);
    var l = p.serverLevel();
    var hand = p.getMainHandItem();
    var v = p.getLookAngle();
    boolean sneak = p.isShiftKeyDown();
    switch (n) {
      case "lullian_astrolabe", "kircher_codex", "regula_artis" -> {
        if (sneak && n.equals("lullian_astrolabe")) engine.action(p, "invert", null);
        else sync(p, true);
        return;
      }
      case "focus_wand" -> {
        engine.action(p, sneak ? "invert" : "cast", null);
        return;
      }
      case "quintessence_crystal" -> {
        if (!p.isCreative()) hand.shrink(1);
        engine.spend(p, -45);
        note(p, "§bCristal • +45 mana");
      }
      case "epistemic_lens" -> {
        var target = w.aim(24);
        var block = w.target(24);
        if (sneak && (target != null || block != null)) {
          var info =
              target != null ? snapshot(target) : Map.of("block", blockId(l.getBlockState(block)));
          p.sendSystemMessage(
              net.minecraft.network.chat.Component.literal(
                  engine.action(p, "inspect", info).toString()));
        } else if (target instanceof LivingEntity mob)
          note(
              p,
              "§d"
                  + mob.getName().getString()
                  + " §f"
                  + Math.ceil(mob.getHealth())
                  + "/"
                  + mob.getMaxHealth()
                  + " ♥"
                  + (mob instanceof Enemy ? " §cHostil" : " §aPacífico"));
        else if (block != null)
          note(
              p,
              "§b"
                  + l.getBlockState(block).getBlock().getName().getString()
                  + " §7• Luz "
                  + l.getMaxLocalRawBrightness(block)
                  + " • "
                  + block.toShortString());
        else note(p, "§bLente • aponte para uma criatura ou bloco.");
        return;
      }
      case "catoptric_blade" -> {
        if (!engine.spend(p, 12)) return;
        if (w.aim(12) instanceof LivingEntity e && !(e instanceof ServerPlayer))
          e.hurt(l.damageSources().indirectMagic(p, p), 10);
        p.addEffect(new MobEffectInstance(MobEffects.DAMAGE_RESISTANCE, 40, 1));
      }
      case "athanor_warhammer" -> {
        if (!engine.spend(p, 16)) return;
        w.near(p.position(), 5.5).stream()
            .filter(e -> e instanceof Enemy)
            .limit(8)
            .forEach(
                e -> {
                  e.hurt(l.damageSources().indirectMagic(p, p), 8);
                  boost(e, new Vec3(v.x * 1.1, .65, v.z * 1.1));
                });
      }
      case "magnetic_halberd" -> {
        if (!engine.spend(p, 10)) return;
        var e = w.aim(16);
        var dest = p.position().add(v.scale(2));
        if (e != null
            && !(e instanceof ServerPlayer)
            && l.noCollision(e, e.getBoundingBox().move(dest.subtract(e.position()))))
          e.teleportTo(dest.x, dest.y, dest.z);
        else boost(p, new Vec3(v.x * 1.35, .55, v.z * 1.35));
      }
      case "musurgia_lyre" -> {
        if (!engine.spend(p, sneak ? 14 : 10)) return;
        if (sneak)
          w.near(p.position(), 10).stream()
              .filter(e -> e instanceof Enemy)
              .limit(6)
              .forEach(
                  e -> {
                    e.hurt(l.damageSources().indirectMagic(p, p), 6);
                    if (e instanceof LivingEntity m)
                      m.addEffect(new MobEffectInstance(MobEffects.MOVEMENT_SLOWDOWN, 80, 2));
                  });
        else {
          p.heal(6);
          p.addEffect(new MobEffectInstance(MobEffects.MOVEMENT_SPEED, 160));
        }
      }
      case "philosopher_pickaxe" -> {
        if (!engine.spend(p, 8)) return;
        Set<String> found = new LinkedHashSet<>();
        for (var pos : BlockPos.withinManhattan(p.blockPosition(), 4, 3, 4)) {
          var st = l.getBlockState(pos);
          if (blockId(st).endsWith("_ore")) found.add(st.getBlock().getName().getString());
          if (found.size() == 4) break;
        }
        note(p, found.isEmpty() ? "§7Nenhum veio próximo" : "§b" + String.join(" • ", found));
      }
      case "sylvan_hatchet" ->
          note(p, "§aQuebre uma tora com copa natural. Agache para cortar só uma.");
      case "chronos_pocketwatch" -> {
        var data = p.getPersistentData();
        String key = "ars_magna:anchor";
        if (sneak || !data.contains(key)) {
          var t = new CompoundTag();
          t.putString("dim", dim(l));
          t.putDouble("x", p.getX());
          t.putDouble("y", p.getY());
          t.putDouble("z", p.getZ());
          data.put(key, t);
          note(p, "§6Âncora • " + p.blockPosition().toShortString());
        } else if (engine.spend(p, 15)) {
          var t = data.getCompound(key);
          if (!teleport(
              p,
              new Vec3(t.getDouble("x"), t.getDouble("y"), t.getDouble("z")),
              t.getString("dim"))) {
            engine.spend(p, -15);
            note(p, "§cDestino obstruído.");
          }
        }
      }
      case "transmutation_chalice" -> {
        if (sneak) note(p, engine.action(p, "chalice", null).toString());
        else {
          p.getCooldowns().addCooldown(hand.getItem(), 300);
          engine.spend(p, -40);
          p.getFoodData().eat(4, .1f);
          cleanse(p);
          note(p, "§bElixir • +40 mana");
        }
      }
    }
    Visuals.spark(l, "star", p.getEyePosition().add(v));
    l.playSound(
        null, p.blockPosition(), SoundEvents.AMETHYST_BLOCK_CHIME, SoundSource.PLAYERS, .7f, 1.25f);
  }

  static void hit(ServerPlayer p, LivingEntity v) {
    if (v instanceof ServerPlayer) return;
    var d = p.getLookAngle();
    switch (name(p.getMainHandItem())) {
      case "catoptric_blade" -> {
        if (v.getType().is(EntityTypeTags.UNDEAD)) v.hurt(p.damageSources().indirectMagic(p, p), 5);
        if (++engine.bind(p).combo % 3 == 0)
          v.addEffect(new MobEffectInstance(MobEffects.BLINDNESS, 60));
      }
      case "athanor_warhammer" -> {
        boost(v, new Vec3(d.x * 1.15, .45, d.z * 1.15));
        v.igniteForSeconds(3);
      }
      case "magnetic_halberd" -> {
        double k = p.isShiftKeyDown() ? 1.5 : -.9;
        boost(v, new Vec3(d.x * k, .35, d.z * k));
      }
    }
  }

  static void armor(ServerPlayer p, long time) {
    var l = p.serverLevel();
    if (name(p.getItemBySlot(EquipmentSlot.HEAD)).equals("crown_of_dignities")) {
      if (l.isNight() || p.getY() < 52)
        p.addEffect(new MobEffectInstance(MobEffects.NIGHT_VISION, 260, 0, false, false));
    }
    if (name(p.getItemBySlot(EquipmentSlot.LEGS)).equals("greaves_of_scale")) {
      if (p.isSprinting())
        p.addEffect(new MobEffectInstance(MobEffects.MOVEMENT_SPEED, 40, 1, false, false));
      if (p.isShiftKeyDown())
        l
            .getEntities(
                p,
                p.getBoundingBox().inflate(6),
                e -> e instanceof ItemEntity || e instanceof ExperienceOrb)
            .stream()
            .limit(10)
            .forEach(e -> e.setPos(p.position()));
    }
    if (name(p.getItemBySlot(EquipmentSlot.FEET)).equals("boots_of_quintessence")) {
      p.addEffect(new MobEffectInstance(MobEffects.JUMP, 40, 0, false, false));
      if (!p.getAbilities().flying)
        for (var pos : BlockPos.withinManhattan(p.blockPosition().below(), 1, 0, 1)) {
          var st = l.getBlockState(pos);
          if ((st.is(Blocks.WATER) || p.isShiftKeyDown() && st.is(Blocks.LAVA))
              && engine.bind(p).edit(pos)) {
            l.setBlockAndUpdate(
                pos, (st.is(Blocks.WATER) ? Blocks.PACKED_ICE : Blocks.BASALT).defaultBlockState());
            TransientBlocks.in(l).add(l, pos, st, 160);
          }
        }
    }
    var attr = p.getAttribute(NeoForgeMod.CREATIVE_FLIGHT);
    if (attr == null) return;
    boolean active =
        name(p.getItemBySlot(EquipmentSlot.CHEST)).equals("levitation_cloak")
            && !p.isCreative()
            && !p.isSpectator();
    if (active && p.getAbilities().flying) active = engine.spend(p, 4);
    if (active && !attr.hasModifier(FLIGHT))
      attr.addTransientModifier(
          new AttributeModifier(FLIGHT, 1, AttributeModifier.Operation.ADD_VALUE));
    if (!active && attr.hasModifier(FLIGHT)) {
      attr.removeModifier(FLIGHT);
      if (!p.mayFly() && p.getAbilities().flying) {
        p.getAbilities().flying = false;
        p.onUpdateAbilities();
        p.addEffect(new MobEffectInstance(MobEffects.SLOW_FALLING, 100));
      }
    }
  }
}
