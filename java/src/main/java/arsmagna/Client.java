package arsmagna;

import com.google.gson.*;
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.text.Normalizer;
import java.util.*;
import net.minecraft.client.*;
import net.minecraft.client.gui.*;
import net.minecraft.client.gui.components.EditBox;
import net.minecraft.client.gui.screens.Screen;
import net.minecraft.network.chat.Component;
import net.neoforged.api.distmarker.Dist;
import net.neoforged.bus.api.*;
import net.neoforged.fml.common.Mod;
import net.neoforged.neoforge.client.event.*;
import net.neoforged.neoforge.common.NeoForge;
import org.lwjgl.glfw.GLFW;

@Mod(value = Magna.ID, dist = Dist.CLIENT)
public final class Client {
  static final int GOLD = 0xfff5cf80,
      TEAL = 0xff76e6d3,
      INK = 0xff13182b,
      BONE = 0xfff2ead4,
      FADED = 0xffa1b0c6;
  static JsonObject state;
  static final KeyMapping OPEN =
      new KeyMapping("key.ars_magna.open", GLFW.GLFW_KEY_G, "itemGroup.ars_magna");
  static final KeyMapping CAST =
      new KeyMapping("key.ars_magna.cast", GLFW.GLFW_KEY_V, "itemGroup.ars_magna");
  static final KeyMapping[] SLOTS = new KeyMapping[8];
  static boolean hud = true;

  public Client(IEventBus bus) {
    bus.addListener(this::keys);
    NeoForge.EVENT_BUS.register(this);
  }

  void keys(RegisterKeyMappingsEvent e) {
    e.register(OPEN);
    e.register(CAST);
    for (int i = 0; i < 8; i++)
      e.register(
          SLOTS[i] =
              new KeyMapping(
                  "key.ars_magna.slot" + (i + 1), GLFW.GLFW_KEY_UNKNOWN, "itemGroup.ars_magna"));
  }

  static void send(String args) {
    var c = Minecraft.getInstance().getConnection();
    if (c != null) c.sendCommand("ars " + args);
  }

  static void receive(Magna.Hud msg) {
    state = JsonParser.parseString(msg.data()).getAsJsonObject();
    if (msg.show()) Minecraft.getInstance().setScreen(new Book());
  }

  @SubscribeEvent
  public void tick(ClientTickEvent.Post e) {
    var mc = Minecraft.getInstance();
    if (mc.player == null || mc.screen != null) return;
    if (OPEN.consumeClick()) send("status");
    if (CAST.consumeClick()) send("cast");
    for (int i = 0; i < 8; i++)
      if (SLOTS[i] != null && SLOTS[i].consumeClick()) send("use " + (i + 1));
  }

  static String s(String key) {
    return state.get(key).getAsString();
  }

  static int n(String key) {
    return state.get(key).getAsInt();
  }

  @SubscribeEvent
  public void overlay(RenderGuiEvent.Post e) {
    var mc = Minecraft.getInstance();
    if (state == null || !hud || mc.options.hideGui || mc.player == null || mc.screen != null)
      return;
    if (Magna.name(mc.player.getMainHandItem()).isEmpty() && n("mana") >= n("max")) return;
    var g = e.getGuiGraphics();
    int w = 129;
    g.fill(6, 6, 6 + w, 35, 0xcc101529);
    g.fill(6, 6, 8, 35, GOLD);
    g.drawString(mc.font, mc.font.plainSubstrByWidth(s("name"), 92), 12, 10, BONE, false);
    g.drawString(mc.font, s("code"), 111, 10, GOLD, false);
    g.fill(12, 24, 78, 28, 0xff333b56);
    g.fill(12, 24, 12 + 66 * n("mana") / n("max"), 28, TEAL);
    g.drawString(mc.font, s("mana") + "/" + s("max"), 83, 22, TEAL, false);
    if (n("wait") > 0) g.drawString(mc.font, n("wait") + " s", 12, 38, GOLD);
  }

  @SubscribeEvent
  public void tooltip(net.neoforged.neoforge.event.entity.player.ItemTooltipEvent e) {
    if (e.getItemStack().isEmpty()) return;
    String text =
        switch (Magna.name(e.getItemStack())) {
          case "lullian_astrolabe" -> "Combine as três letras. Agache para inverter.";
          case "kircher_codex" -> "Abra o grimório e consulte os estudos de Kircher.";
          case "focus_wand" -> "Use para conjurar. Agache para inverter.";
          case "epistemic_lens" -> "Examine o alvo. Agache para consultar a Escala dos Seres.";
          case "regula_artis" -> "Consulte as regras e configure a barra de mana.";
          case "quintessence_crystal" -> "Restaura até 45 de mana.";
          case "levitation_cloak" -> "Plane ou pule duas vezes para voar. Voo custa 8 mana/s.";
          case "crown_of_dignities" -> "Visão noturna e +25% na regeneração de mana.";
          case "greaves_of_scale" -> "Corra mais rápido e agache para atrair itens.";
          case "boots_of_quintessence" -> "Caminhe na água e agache para solidificar lava.";
          case "catoptric_blade" -> "Raio de luz e resistência por 2 s • 12 mana";
          case "athanor_warhammer" -> "Afaste inimigos com uma onda sísmica • 16 mana";
          case "magnetic_halberd" -> "Atraia o alvo ou avance • 10 mana";
          case "musurgia_lyre" -> "Cure-se ou agache para atingir inimigos • 10 / 14 mana";
          case "philosopher_pickaxe" ->
              "Detecte minérios e extraia veios. Agache para minerar só um.";
          case "sylvan_hatchet" -> "Derrube árvores com copa. Agache para cortar uma tora.";
          case "chronos_pocketwatch" -> "Agache para marcar. Use em pé para voltar • 15 mana";
          case "transmutation_chalice" ->
              "Beba o elixir ou agache para transmutar o item na outra mão.";
          default -> "";
        };
    if (!text.isEmpty()) e.getToolTip().add(Component.literal("§7" + text));
  }

  static final class Entry {
    final JsonArray row;
    final int ordinal;
    final String search;

    Entry(JsonArray r, int i) {
      row = r;
      ordinal = i;
      search =
          fold(
              text(1) + " " + text(3) + " " + text(4) + " " + text(9) + " " + text(14) + " "
                  + text(5));
    }

    String text(int i) {
      return row.get(i).getAsString();
    }

    boolean known() {
      return (state.getAsJsonArray("known").get(ordinal / 8).getAsInt() & (1 << (ordinal % 8)))
          != 0;
    }

    boolean favorite() {
      return state.getAsJsonArray("fav").contains(new JsonPrimitive(ordinal));
    }
  }

  static String fold(String s) {
    return Normalizer.normalize(s, Normalizer.Form.NFD)
        .replaceAll("\\p{M}", "")
        .toLowerCase(Locale.ROOT);
  }

  static final List<Entry> entries = new ArrayList<>();

  static void load() {
    if (!entries.isEmpty()) return;
    try (var r =
        new InputStreamReader(
            Objects.requireNonNull(Client.class.getResourceAsStream("/codex.json")),
            StandardCharsets.UTF_8)) {
      for (var row : JsonParser.parseReader(r).getAsJsonArray())
        entries.add(new Entry(row.getAsJsonArray(), entries.size()));
    } catch (IOException ex) {
      throw new UncheckedIOException(ex);
    }
  }

  static final class Book extends Screen {
    static final String LETTERS = "BCDEFGHIK";
    final List<Entry> results = new ArrayList<>();
    final List<Hit> hits = new ArrayList<>();

    record Hit(int x, int y, int w, int h, Runnable action) {
      boolean contains(double a, double b) {
        return a >= x && a < x + w && b >= y && b < y + h;
      }
    }

    int left, top, w, h, split, rows, scroll, filter, page, mode;
    int mx, my, detailScroll;
    boolean inverse, disc, rules;
    Entry selected;
    EditBox query;
    GuiGraphics g;

    Book() {
      super(Component.literal("Ars Magna"));
      load();
      selected = entries.stream().filter(e -> e.text(0).equals(s("id"))).findFirst().orElse(null);
      if (selected == null) {
        selected =
            entries.stream()
                .filter(e -> e.text(10).equals(s("id")))
                .findFirst()
                .orElse(entries.get(0));
        inverse = true;
      }
      rules =
          Minecraft.getInstance().player != null
              && Magna.name(Minecraft.getInstance().player.getMainHandItem())
                  .equals("regula_artis");
      if (s("id").startsWith("IV:")
          && !s("id").equals(selected.text(0))
          && !s("id").equals(selected.text(10))) {
        String active = s("id");
        if (active.matches("IV:.*:[TPD]")) {
          String base = active.substring(0, active.length() - 2);
          selected =
              entries.stream()
                  .filter(e -> e.text(0).equals(base) || e.text(10).equals(base))
                  .findFirst()
                  .orElse(selected);
          inverse = selected.text(10).equals(base);
          mode = 1 + "PTD".indexOf(active.charAt(active.length() - 1));
        }
      }
      disc =
          Minecraft.getInstance().player != null
              && Magna.name(Minecraft.getInstance().player.getMainHandItem())
                  .equals("lullian_astrolabe")
              && selected.text(2).equals("IV");
    }

    @Override
    public boolean isPauseScreen() {
      return false;
    }

    @Override
    protected void init() {
      w = Math.min(500, width - 10);
      h = Math.min(300, height - 10);
      left = (width - w) / 2;
      top = (height - h) / 2;
      split = Math.max(136, w * 43 / 100);
      rows = (h - 113) / 14;
      query = new EditBox(font, left + 11, top + 35, split - 22, 16, Component.literal("Buscar"));
      query.setHint(Component.literal("Código, efeito ou nome"));
      query.setMaxLength(40);
      query.setResponder(
          v -> {
            scroll = 0;
            refresh();
          });
      addRenderableWidget(query);
      refresh();
      scroll = Math.max(0, results.indexOf(selected) - 1);
    }

    void refresh() {
      String q = fold(query.getValue().trim());
      results.clear();
      for (var e : entries) {
        if (filter == 1 && !e.favorite()
            || filter == 2 && !e.known()
            || filter >= 3 && !e.text(2).equals(new String[] {"A", "T", "III", "IV"}[filter - 3]))
          continue;
        if (e.search.contains(q)) results.add(e);
      }
      results.sort(
          Comparator.comparingInt(
              e -> e.text(1).equalsIgnoreCase(q) ? 0 : e.search.startsWith(q) ? 1 : 2));
      if (!q.isEmpty() && !results.isEmpty()) choose(results.get(0));
    }

    void choose(Entry e) {
      selected = e;
      inverse = false;
      page = 0;
      mode = 0;
      detailScroll = 0;
    }

    void label(String text, int x, int y, int color) {
      g.drawString(font, text, left + x, top + y, color, false);
    }

    void rect(int x, int y, int dx, int dy, int c) {
      g.fill(left + x, top + y, left + x + dx, top + y + dy, c);
    }

    void button(String text, int x, int y, int dx, boolean active, Runnable action) {
      var hit = new Hit(x, y, dx, 15, action);
      hits.add(hit);
      boolean hover = hit.contains(mx, my);
      rect(x, y, dx, 15, hover ? 0xff425071 : active ? 0xff285052 : 0xff26304a);
      if (active) rect(x, y + 14, dx, 1, TEAL);
      String clipped = font.plainSubstrByWidth(text, dx - 2);
      label(
          clipped,
          x + (dx - font.width(clipped)) / 2,
          y + 4,
          hover ? 0xffffffff : active ? TEAL : BONE);
    }

    String code() {
      String id = selected.text(inverse ? 10 : 0);
      if (mode > 0 && selected.text(2).equals("IV")) return id + ":" + "PTD".charAt(mode - 1);
      return id;
    }

    void apply() {
      send("select " + code());
    }

    void list() {
      String[] filters = {"Todos", "★", "✓", "A", "T", "III", "IV"};
      int x = 9;
      for (int i = 0; i < filters.length; i++) {
        int j = i;
        int dx = i == 0 ? 35 : (split - 54) / 6;
        button(
            filters[i],
            x,
            56,
            dx,
            i == filter,
            () -> {
              filter = j;
              scroll = 0;
              refresh();
            });
        x += dx + 1;
      }
      scroll = Math.clamp(scroll, 0, Math.max(0, results.size() - rows));
      for (int i = 0; i < rows && i + scroll < results.size(); i++) {
        Entry e = results.get(i + scroll);
        int y = 76 + i * 14;
        Hit hit = new Hit(8, y, split - 16, 14, () -> choose(e));
        hits.add(hit);
        if (selected == e || hit.contains(mx, my))
          rect(8, y, split - 16, 14, selected == e ? 0xff28404f : 0xff222d43);
        label(e.text(1), 11, y + 3, e.known() ? TEAL : GOLD);
        label(font.plainSubstrByWidth(e.text(3), split - 53), 35, y + 3, BONE);
        if (hit.contains(mx, my) && font.width(e.text(3)) > split - 53)
          setTooltipForNextRenderPass(Component.literal(e.text(3)));
        if (e.favorite()) label("★", split - 17, y + 3, GOLD);
      }
      if (results.isEmpty()) label("Sem resultados", 12, 85, FADED);
      button("<", 9, h - 27, 18, false, () -> scroll -= rows);
      button(">", split - 27, h - 27, 18, false, () -> scroll += rows);
      String range =
          results.isEmpty()
              ? "0"
              : (scroll + 1)
                  + "–"
                  + Math.min(results.size(), scroll + rows)
                  + " / "
                  + results.size();
      label(range, (split - font.width(range)) / 2, h - 23, FADED);
    }

    void wheel() {
      int cx = split / 2, cy = h / 2 + 2, r = Math.min(split / 2 - 13, (h - 91) / 2);
      String letters = selected.text(2).equals("IV") ? selected.text(1) : "BBB";
      for (int i = 0; i < 3; i++) {
        int radius = r - i * (r - 26) / 2;
        for (int k = 0; k < 100; k++) {
          double a = k * Math.PI / 50;
          rect(
              cx + (int) Math.round(Math.sin(a) * radius),
              cy - (int) Math.round(Math.cos(a) * radius),
              1,
              1,
              0xff786647);
        }
        for (int k = 0; k < 9; k++) {
          int ring = i, j = k;
          char letter = LETTERS.charAt(k);
          double a = k * Math.PI * 2 / 9;
          int xx = cx + (int) Math.round(Math.sin(a) * radius),
              yy = cy - (int) Math.round(Math.cos(a) * radius);
          button(
              "" + letter,
              xx - 6,
              yy - 7,
              13,
              letters.charAt(i) == letter,
              () -> {
                var str = new StringBuilder(letters);
                str.setCharAt(ring, LETTERS.charAt(j));
                entries.stream()
                    .filter(e -> e.text(1).equals(str.toString()))
                    .findFirst()
                    .ifPresent(this::choose);
              });
        }
      }
      label("IV  •  729 tríades", cx - font.width("IV  •  729 tríades") / 2, 36, FADED);
      label(letters, cx - font.width(letters) / 2, cy - 4, GOLD);
      label("De fora para dentro", cx - font.width("De fora para dentro") / 2, h - 24, FADED);
    }

    @Override
    public void renderBackground(GuiGraphics g, int x, int y, float dt) {}

    @Override
    public void render(GuiGraphics graphics, int x, int y, float dt) {
      g = graphics;
      hits.clear();
      mx = x - left;
      my = y - top;
      query.setVisible(!disc && !rules);
      g.fill(0, 0, width, height, 0xa2090b13);
      rect(0, 0, w, h, INK);
      g.renderOutline(left, top, w, h, 0xffad8c55);
      rect(4, 4, w - 8, 24, 0xff20283f);
      rect(split, 32, 1, h - 39, 0xff4b5064);
      label("ARS MAGNA", 12, 12, GOLD);
      if (rules) {
        label("REGULA ARTIS", split, 12, GOLD);
        button("×", w - 25, 8, 17, false, this::onClose);
        var r = state.getAsJsonObject("rules");
        int bx = (w - 210) / 2;
        boolean op = state.get("admin").getAsBoolean();
        label(
            op
                ? "Clique para alternar as regras do mundo."
                : "Somente operadores podem alterar as regras.",
            bx,
            44,
            FADED);
        button(
            "Dificuldade • " + r.get("difficulty").getAsString(),
            bx,
            65,
            210,
            op,
            () -> {
              if (op) send("rules difficulty");
            });
        button(
            "Mana • " + r.get("manaMode").getAsString(),
            bx,
            86,
            210,
            op,
            () -> {
              if (op) send("rules mana");
            });
        button(
            "Alterar terreno • "
                + (r.get("allowTerrainModification").getAsBoolean() ? "sim" : "não"),
            bx,
            107,
            210,
            op,
            () -> {
              if (op) send("rules terrain");
            });
        button(
            "Barra de mana • " + (hud ? "visível" : "oculta"), bx, 128, 210, hud, () -> hud = !hud);
        button("Abrir grimório", bx, 159, 210, false, () -> rules = false);
        return;
      }
      button(
          disc ? "Lista" : "Discos",
          split - 55,
          8,
          47,
          disc,
          () -> {
            disc = !disc;
            if (disc && !selected.text(2).equals("IV")) choose(entries.get(90));
            setFocused(null);
          });
      label(s("count") + " / 819", split + 9, 12, TEAL);
      if (w > 380)
        button(
            "Regras",
            w - 121,
            8,
            46,
            false,
            () -> {
              rules = true;
              setFocused(null);
            });
      button(hud ? "HUD +" : "HUD −", w - 71, 8, 41, hud, () -> hud = !hud);
      button("×", w - 25, 8, 17, false, this::onClose);
      if (disc) wheel();
      else list();
      int x0 = split + 10, rw = w - x0 - 10;
      Entry e = selected;
      label(font.plainSubstrByWidth(e.text(1) + "  " + e.text(3), rw), x0, 36, GOLD);
      label(font.plainSubstrByWidth(e.text(4), rw), x0, 48, FADED);
      label(e.text(7) + " mana   " + e.text(8) + " s   " + e.text(9), x0, 61, TEAL);
      int third = (rw - 4) / 3;
      for (int i = 0; i < 3; i++) {
        int j = i;
        button(
            new String[] {"Efeito", "Estudo", "Atalhos"}[i],
            x0 + i * (third + 2),
            74,
            third,
            page == i,
            () -> {
              page = j;
              detailScroll = 0;
            });
      }
      if (page == 2) {
        for (int i = 0; i < 8; i++) {
          int j = i + 1;
          int xx = x0 + i % 4 * (rw / 4), yy = 96 + i / 4 * 18;
          var slot = state.getAsJsonArray("slots").get(i);
          String id = slot.isJsonNull() ? "–" : slot.getAsString().split(":")[1];
          button(
              j + " " + id,
              xx,
              yy,
              rw / 4 - 1,
              false,
              () -> {
                if (hasShiftDown()) {
                  apply();
                  send("slot " + j);
                } else {
                  send("use " + j);
                  onClose();
                }
              });
        }
        g.drawWordWrap(
            font,
            Component.literal("Clique para escolher. Shift + clique para gravar a magia."),
            left + x0,
            top + 136,
            rw,
            FADED);
      } else {
        String body = page == 0 ? e.text(inverse ? 11 : 5) : e.text(6);
        if (page == 1)
          body += "\n\n" + e.text(12) + "\nÁrvore " + e.text(14) + " • Forma " + e.text(15);
        else if (!e.text(13).isBlank()) body += "\n\n§6Sinergia • " + e.text(13);
        if (page == 1) {
          var study = e.row.get(17).getAsJsonObject();
          for (String k :
              List.of(
                  "figureTTriangleLabel",
                  "binaryReadingPt",
                  "correlativesPt",
                  "evacuationSummaryPt",
                  "readingModeDoctrinePt",
                  "synergyDoctrinePt",
                  "sourceCitation")) {
            if (study.has(k) && !study.get(k).isJsonNull())
              body += "\n\n" + study.get(k).getAsString();
          }
        }
        int yy = 96;
        var lines = font.split(Component.literal(body), rw - 7);
        int max = Math.max(0, lines.size() - (h - 146) / 10);
        detailScroll = Math.clamp(detailScroll, 0, max);
        if (max > 0) {
          rect(w - 12, 96, 2, h - 147, 0xff283648);
          rect(w - 12, 96 + (h - 165) * detailScroll / max, 2, 18, GOLD);
        }
        for (var line : lines.subList(detailScroll, lines.size())) {
          if (yy + 9 > h - 51) break;
          g.drawString(font, line, left + x0, top + yy, BONE, false);
          yy += 10;
        }
      }
      button(
          inverse ? "Inversa" : "Original",
          x0,
          h - 45,
          rw / 2 - 2,
          inverse,
          () -> {
            if (e.text(2).equals("III"))
              entries.stream()
                  .filter(t -> t.text(0).equals(e.text(10)))
                  .findFirst()
                  .ifPresent(this::choose);
            else inverse = !inverse;
          });
      button(
          e.text(2).equals("IV")
              ? new String[] {"Modo auto", "Vertical", "Transversal", "Diagonal"}[mode]
              : "Fig. " + e.text(2),
          x0 + rw / 2,
          h - 45,
          rw - rw / 2,
          false,
          () -> {
            if (e.text(2).equals("IV")) mode = (mode + 1) % 4;
          });
      button(
          e.favorite() ? "★" : "☆",
          x0,
          h - 26,
          24,
          e.favorite(),
          () -> {
            apply();
            send("favorite");
          });
      button(
          "Selecionar",
          x0 + 27,
          h - 26,
          rw - 27,
          true,
          () -> {
            apply();
            onClose();
          });
      super.render(graphics, x, y, dt);
    }

    @Override
    public boolean mouseClicked(double x, double y, int b) {
      for (var hit : hits)
        if (hit.contains(x - left, y - top)) {
          setFocused(null);
          hit.action.run();
          return true;
        }
      return super.mouseClicked(x, y, b);
    }

    @Override
    public boolean mouseScrolled(double x, double y, double dx, double dy) {
      if (x - left > split) detailScroll -= Math.signum(dy) * 2;
      else scroll -= Math.signum(dy) * 3;
      return true;
    }

    @Override
    public boolean keyPressed(int key, int scan, int mods) {
      if (key == GLFW.GLFW_KEY_ENTER && !results.isEmpty()) {
        apply();
        onClose();
        return true;
      }
      return super.keyPressed(key, scan, mods);
    }
  }
}
