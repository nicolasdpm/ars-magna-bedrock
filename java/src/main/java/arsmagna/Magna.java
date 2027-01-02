package arsmagna;

import static net.minecraft.commands.Commands.*;

import com.mojang.brigadier.arguments.*;
import java.util.*;
import net.minecraft.core.registries.*;
import net.minecraft.network.chat.Component;
import net.minecraft.network.codec.*;
import net.minecraft.network.protocol.common.custom.CustomPacketPayload;
import net.minecraft.resources.ResourceLocation;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.world.*;
import net.minecraft.world.item.*;
import net.neoforged.bus.api.*;
import net.neoforged.fml.common.Mod;
import net.neoforged.neoforge.common.NeoForge;
import net.neoforged.neoforge.event.*;
import net.neoforged.neoforge.event.entity.player.*;
import net.neoforged.neoforge.event.server.*;
import net.neoforged.neoforge.event.tick.*;
import net.neoforged.neoforge.network.PacketDistributor;
import net.neoforged.neoforge.network.event.RegisterPayloadHandlersEvent;
import net.neoforged.neoforge.registries.*;
import org.slf4j.*;

@Mod(Magna.ID)
public final class Magna {
  public static final String ID = "ars_magna";
  static final Logger LOG = LoggerFactory.getLogger(ID);
  static final DeferredRegister.Items ITEMS = DeferredRegister.createItems(ID);
  static final DeferredRegister<CreativeModeTab> TABS =
      DeferredRegister.create(Registries.CREATIVE_MODE_TAB, ID);
  static final Map<String, DeferredItem<Item>> REG = new LinkedHashMap<>();
  static Engine engine;

  public Magna(IEventBus bus) {
    for (String name :
        ("lullian_astrolabe kircher_codex focus_wand epistemic_lens regula_artis"
             + " quintessence_crystal levitation_cloak crown_of_dignities greaves_of_scale"
             + " boots_of_quintessence catoptric_blade athanor_warhammer magnetic_halberd"
             + " musurgia_lyre philosopher_pickaxe sylvan_hatchet chronos_pocketwatch"
             + " transmutation_chalice")
            .split(" ")) REG.put(name, ITEMS.register(name, () -> make(name)));
    TABS.register(
        "arsenal",
        () ->
            CreativeModeTab.builder()
                .title(Component.translatable("itemGroup.ars_magna"))
                .icon(() -> REG.get("lullian_astrolabe").toStack())
                .displayItems((params, out) -> REG.values().forEach(i -> out.accept(i.get())))
                .build());
    ITEMS.register(bus);
    TABS.register(bus);
    bus.addListener(this::network);
    NeoForge.EVENT_BUS.register(this);
    NeoForge.EVENT_BUS.register(new Events());
  }

  static Item make(String n) {
    var prop = new Item.Properties().rarity(Rarity.RARE);
    if (n.equals("quintessence_crystal")) return new Item(prop);
    prop.stacksTo(1);
    var tier = Tiers.DIAMOND;
    return switch (n) {
      case "levitation_cloak" -> new ElytraItem(prop.durability(864));
      case "crown_of_dignities" ->
          new ArmorItem(ArmorMaterials.DIAMOND, ArmorItem.Type.HELMET, prop.durability(363));
      case "greaves_of_scale" ->
          new ArmorItem(ArmorMaterials.DIAMOND, ArmorItem.Type.LEGGINGS, prop.durability(495));
      case "boots_of_quintessence" ->
          new ArmorItem(ArmorMaterials.DIAMOND, ArmorItem.Type.BOOTS, prop.durability(429));
      case "sylvan_hatchet" ->
          new AxeItem(tier, prop.attributes(AxeItem.createAttributes(tier, 5, -3)));
      case "philosopher_pickaxe" ->
          new PickaxeItem(tier, prop.attributes(PickaxeItem.createAttributes(tier, 1, -2.8f)));
      case "catoptric_blade", "athanor_warhammer", "magnetic_halberd" ->
          new SwordItem(
              tier,
              prop.attributes(
                  SwordItem.createAttributes(
                      tier,
                      n.startsWith("athanor") ? 7 : 4,
                      n.startsWith("athanor") ? -3.2f : -2.4f)));
      default -> new Item(prop);
    };
  }

  static String name(ItemStack s) {
    var key = BuiltInRegistries.ITEM.getKey(s.getItem());
    return ID.equals(key.getNamespace()) ? key.getPath() : "";
  }

  static void note(ServerPlayer p, String msg) {
    if (msg.startsWith("§b[") && msg.contains("§7:") && msg.length() > 58) {
      String title = msg.substring(0, msg.indexOf("§7:"));
      String body = msg.substring(msg.indexOf("§7:") + 3).trim();
      if (!body.isEmpty() && body.length() < 33) title += " §7• " + body;
      else if (msg.contains("NOVO!")) title += " §6• NOVO!";
      msg = title;
    }
    p.displayClientMessage(
        Component.literal(msg.length() > 64 ? msg.substring(0, 60) + "…" : msg), true);
  }

  record Hud(String data, boolean show) implements CustomPacketPayload {
    static final Type<Hud> TYPE = new Type<>(ResourceLocation.fromNamespaceAndPath(ID, "grimoire"));

    public Type<Hud> type() {
      return TYPE;
    }
  }

  private void network(RegisterPayloadHandlersEvent event) {
    event
        .registrar("1")
        .playToClient(
            Hud.TYPE,
            StreamCodec.composite(
                ByteBufCodecs.STRING_UTF8, Hud::data, ByteBufCodecs.BOOL, Hud::show, Hud::new),
            (msg, ctx) -> Client.receive(msg));
  }

  static void sync(ServerPlayer p, boolean open) {
    var port = engine.bind(p);
    String data = engine.status(p);
    if (!open && data.equals(port.lastHud)) return;
    port.lastHud = data;
    PacketDistributor.sendToPlayer(p, new Hud(data, open));
  }

  @SubscribeEvent
  public void start(ServerAboutToStartEvent e) {
    engine = new Engine();
    LOG.info("Ars Magna • motor de feitiços iniciado");
  }

  @SubscribeEvent
  public void started(ServerStartedEvent e) {
    engine.run("", "config", Rules.get(e.getServer()).json());
  }

  @SubscribeEvent
  public void stop(ServerStoppedEvent e) {
    engine = null;
  }

  @SubscribeEvent
  public void login(PlayerEvent.PlayerLoggedInEvent e) {
    if (e.getEntity() instanceof ServerPlayer p) sync(p, false);
  }

  @SubscribeEvent
  public void logout(PlayerEvent.PlayerLoggedOutEvent e) {
    if (e.getEntity() instanceof ServerPlayer p && engine != null) engine.save(p, true);
  }

  @SubscribeEvent
  public void clone(PlayerEvent.Clone e) {
    if (e.getOriginal() instanceof ServerPlayer old
        && e.getEntity() instanceof ServerPlayer fresh) {
      engine.save(old, true);
      for (String key : List.of("ars_magna:book", "ars_magna:anchor"))
        if (old.getPersistentData().contains(key))
          fresh.getPersistentData().put(key, old.getPersistentData().get(key).copy());
    }
  }

  @SubscribeEvent
  public void change(PlayerEvent.PlayerChangedDimensionEvent e) {
    if (e.getEntity() instanceof ServerPlayer p) engine.action(p, "clear", null);
  }

  @SubscribeEvent
  public void tick(ServerTickEvent.Post e) {
    var server = e.getServer();
    long t = server.overworld().getGameTime();
    engine.tick(t);
    if (t % 5 == 0) for (var l : server.getAllLevels()) TransientBlocks.in(l).tick(l);
    for (ServerPlayer p : server.getPlayerList().getPlayers()) {
      var port = engine.bind(p);
      Events.observe(port);
      if (t % 10 == 0) {
        Gear.armor(p, t);
        sync(p, false);
      }
      if (t % 100 == 0) engine.save(p, false);
    }
  }

  @SubscribeEvent
  public void use(PlayerInteractEvent.RightClickItem e) {
    if (e.getHand() != InteractionHand.MAIN_HAND) return;
    String n = name(e.getItemStack());
    if (n.isEmpty()
        || Set.of(
                "levitation_cloak",
                "crown_of_dignities",
                "greaves_of_scale",
                "boots_of_quintessence")
            .contains(n)) return;
    e.setCanceled(true);
    e.setCancellationResult(InteractionResult.SUCCESS);
    if (e.getEntity() instanceof ServerPlayer p
        && !p.isSpectator()
        && !p.getCooldowns().isOnCooldown(e.getItemStack().getItem())) {
      p.getCooldowns().addCooldown(e.getItemStack().getItem(), 5);
      Gear.use(p, n);
      engine.save(p, false);
      sync(p, false);
    }
  }

  @SubscribeEvent
  public void commands(RegisterCommandsEvent e) {
    var root =
        literal("ars")
            .executes(
                c -> {
                  sync(c.getSource().getPlayerOrException(), true);
                  return 1;
                });
    for (String op : List.of("invert", "favorite", "gesture", "cast", "status")) {
      root.then(literal(op).executes(c -> command(c.getSource().getPlayerOrException(), op, null)));
    }
    root.then(
        literal("select")
            .then(
                argument("code", StringArgumentType.greedyString())
                    .executes(
                        c ->
                            command(
                                c.getSource().getPlayerOrException(),
                                "select",
                                StringArgumentType.getString(c, "code")))));
    for (String op : List.of("slot", "use"))
      root.then(
          literal(op)
              .then(
                  argument("n", IntegerArgumentType.integer(1, 8))
                      .executes(
                          c ->
                              command(
                                  c.getSource().getPlayerOrException(),
                                  op,
                                  IntegerArgumentType.getInteger(c, "n") - 1))));
    var rules = literal("rules").requires(src -> src.hasPermission(2));
    for (String option : List.of("mana", "terrain", "difficulty"))
      rules.then(
          literal(option)
              .executes(
                  c -> {
                    var p = c.getSource().getPlayerOrException();
                    var r = Rules.get(p.server);
                    r.next(option);
                    engine.run("", "config", r.json());
                    for (var player : p.server.getPlayerList().getPlayers()) sync(player, false);
                    return 1;
                  }));
    root.then(rules);
    e.getDispatcher().register(root);
  }

  static int command(ServerPlayer p, String op, Object value) {
    if (p.isSpectator() || value instanceof String s && s.length() > 32) return 0;
    if (op.equals("gesture")) {
      Events.simple(p, "emote");
      p.swing(InteractionHand.MAIN_HAND, true);
      return 1;
    }
    if (op.equals("cast") && !name(p.getMainHandItem()).equals("focus_wand")) {
      note(p, "§eSegure o Cajado de Foco.");
      return 0;
    }
    if (op.equals("status")) {
      sync(p, true);
      return 1;
    }
    Object result = engine.action(p, op, value);
    if (op.equals("favorite"))
      note(p, (boolean) result ? "§6★ Favorito" : "§7Removido dos favoritos");
    if (op.equals("slot")) note(p, "§6Atalho " + ((int) value + 1) + " salvo");
    if (op.equals("select") && !((boolean) result)) note(p, "§cCódigo desconhecido");
    engine.save(p, false);
    sync(p, false);
    return 1;
  }
}
