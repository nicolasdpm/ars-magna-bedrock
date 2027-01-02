import java.awt.*;
import java.awt.image.*;
import java.io.File;
import javax.imageio.ImageIO;

class Icons {
  static Graphics2D g;
  static final int K = 0x15142b,
      D = 0x373461,
      P = 0x7953ab,
      V = 0xbf85ea,
      G = 0xe0a74c,
      H = 0xffed9b,
      C = 0x44c9c3,
      L = 0xc1fff0,
      T = 0x236072,
      R = 0xbc543e;

  static void line(int color, int size, int... p) {
    g.setColor(new Color(color));
    g.setStroke(new BasicStroke(size, BasicStroke.CAP_ROUND, BasicStroke.JOIN_ROUND));
    for (int i = 2; i < p.length; i += 2) g.drawLine(p[i - 2], p[i - 1], p[i], p[i + 1]);
  }

  static void poly(int c, int... p) {
    Polygon q = new Polygon();
    for (int i = 0; i < p.length; i += 2) q.addPoint(p[i], p[i + 1]);
    g.setColor(new Color(c));
    g.fillPolygon(q);
  }

  static void disk(int x, int y, int r, int color) {
    g.setColor(new Color(color));
    g.fillOval(x - r, y - r, 2 * r + 1, 2 * r + 1);
  }

  static void gem(int x, int y, int size) {
    disk(x, y, size + 1, K);
    disk(x, y, size, G);
    disk(x, y, size - 1, T);
    disk(x, y - 1, size - 2, C);
    disk(x - 1, y - 2, 1, L);
  }

  static void shaft() {
    line(K, 5, 4, 27, 21, 10);
    line(G, 3, 4, 27, 21, 10);
    line(H, 1, 3, 27, 20, 10);
    line(D, 3, 7, 24, 12, 19);
    line(P, 1, 6, 24, 11, 19);
    disk(4, 27, 2, G);
    disk(4, 26, 1, H);
  }

  static void draw(String name) {
    switch (name) {
      case "lullian_astrolabe", "chronos_pocketwatch" -> {
        boolean clock = name.startsWith("chrono");
        disk(15, 3, 3, G);
        disk(15, 3, 1, K);
        disk(15, 17, 13, K);
        disk(15, 17, 12, G);
        disk(15, 17, 11, H);
        disk(15, 17, 10, D);
        if (!clock) {
          disk(15, 17, 8, C);
          disk(15, 17, 7, T);
          disk(15, 17, 5, D);
          line(H, 1, 9, 21, 15, 10, 21, 21, 9, 21);
        }
        for (int i = 0; i < 12; i++) {
          double a = Math.PI * i / 6;
          disk(
              15 + (int) Math.round(Math.sin(a) * 10),
              17 + (int) Math.round(Math.cos(a) * 10),
              i % 3 == 0 ? 1 : 0,
              H);
        }
        if (clock) line(L, 2, 15, 9, 15, 17, 20, 19);
        else line(V, 1, 6, 15, 24, 19);
        gem(15, 17, 3);
      }
      case "kircher_codex", "regula_artis" -> {
        boolean book = name.startsWith("kircher");
        poly(K, 4, 5, 25, 2, 28, 23, 8, 29);
        poly(H, 7, 7, 24, 4, 26, 23, 8, 27);
        poly(book ? P : T, 4, 5, 24, 2, 27, 21, 7, 26);
        poly(book ? D : C, 8, 7, 22, 5, 24, 19, 10, 22);
        line(G, 2, 5, 6, 8, 25, 26, 21);
        line(H, 1, 5, 6, 24, 3);
        if (book) {
          line(G, 1, 10, 14, 16, 7, 23, 13, 17, 21, 10, 14);
          gem(16, 14, 4);
          poly(R, 18, 23, 22, 22, 23, 30, 20, 28, 18, 31);
        } else {
          line(H, 2, 12, 10, 20, 9, 12, 10);
          line(D, 2, 13, 14, 21, 13);
          line(T, 2, 14, 18, 20, 17);
          gem(24, 21, 4);
        }
      }
      case "quintessence_crystal" -> {
        poly(K, 15, 1, 25, 10, 21, 23, 14, 30, 6, 20, 7, 9);
        poly(P, 15, 3, 24, 10, 20, 22, 14, 28, 7, 19, 8, 10);
        poly(V, 8, 10, 15, 3, 18, 12, 14, 28);
        poly(C, 15, 3, 24, 10, 18, 12);
        poly(L, 8, 10, 15, 3, 13, 11);
        line(H, 1, 5, 16, 14, 20, 25, 15);
        disk(14, 20, 2, G);
        disk(14, 19, 1, H);
      }
      case "levitation_cloak" -> {
        poly(K, 11, 3, 21, 3, 26, 9, 30, 27, 19, 24, 15, 30, 2, 26, 7, 8);
        poly(P, 12, 4, 20, 4, 25, 10, 28, 25, 19, 22, 15, 28, 4, 25, 8, 9);
        poly(D, 15, 6, 19, 6, 24, 23, 17, 21, 14, 26, 7, 24);
        line(G, 2, 8, 9, 16, 12, 24, 9);
        gem(16, 12, 4);
        line(V, 1, 11, 14, 8, 22, 11, 19);
        line(H, 1, 5, 25, 15, 28, 19, 23, 28, 26);
      }
      case "crown_of_dignities" -> {
        poly(G, 2, 7, 10, 14, 15, 3, 21, 14, 29, 7, 25, 25, 6, 25);
        poly(D, 5, 12, 10, 17, 16, 8, 21, 17, 27, 12, 24, 22, 7, 22);
        line(H, 2, 6, 22, 24, 22);
        line(G, 2, 7, 18, 24, 18);
        gem(16, 18, 5);
        for (int x : new int[] {3, 15, 28}) disk(x, x == 15 ? 4 : 8, 2, H);
      }
      case "boots_of_quintessence", "greaves_of_scale" -> {
        boolean boots = name.startsWith("boots");
        for (int x : new int[] {4, 17}) {
          poly(D, x, 6, x + 10, 6, x + 9, 19, x + 12, 22, x + 12, 26, x, 26);
          poly(T, x + 2, 7, x + 9, 7, x + 7, 20, x + 10, 22, x + 9, 24, x + 2, 24);
          line(C, 2, x + 3, 10, x + 3, 22);
          line(G, 3, x, 7, x + 10, 7);
          line(H, 1, x, 6, x + 9, 6);
          line(G, 2, x, 25, x + 11, 25);
          if (boots) gem(x + 4, 17, 3);
        }
        if (!boots) {
          line(D, 6, 7, 10, 23, 10);
          line(G, 3, 4, 6, 27, 6);
          gem(16, 7, 5);
        }
      }
      case "musurgia_lyre" -> {
        for (int x = 10; x <= 22; x += 3) line(L, 1, x, 10, x, 23);
        line(D, 6, 9, 5, 5, 10, 7, 19, 15, 26, 24, 20, 27, 10, 23, 5);
        line(G, 3, 9, 5, 5, 10, 7, 19, 15, 26, 24, 20, 27, 10, 23, 5);
        line(H, 2, 6, 10, 26, 10);
        line(G, 3, 10, 27, 22, 27);
        gem(16, 24, 4);
      }
      case "transmutation_chalice" -> {
        line(G, 4, 16, 15, 16, 26);
        line(H, 3, 9, 27, 23, 27);
        poly(G, 4, 5, 28, 5, 25, 14, 20, 19, 12, 19, 7, 14);
        poly(D, 7, 7, 25, 7, 22, 15, 11, 15);
        line(H, 2, 4, 5, 28, 5);
        line(P, 3, 9, 9, 23, 9);
        gem(16, 16, 4);
      }
      default -> {
        shaft();
        switch (name) {
          case "focus_wand" -> {
            line(G, 3, 14, 8, 16, 15, 23, 17, 27, 14);
            gem(22, 9, 6);
            disk(26, 4, 2, L);
          }
          case "epistemic_lens" -> {
            gem(20, 11, 10);
            disk(20, 11, 6, C);
            line(L, 2, 15, 10, 18, 6, 21, 6);
          }
          case "catoptric_blade" -> {
            poly(C, 11, 17, 24, 4, 30, 1, 28, 8, 15, 21);
            line(L, 2, 12, 17, 28, 2);
            line(G, 3, 6, 13, 18, 25);
            gem(12, 19, 4);
          }
          case "athanor_warhammer" -> {
            line(K, 13, 13, 6, 25, 18);
            line(P, 10, 13, 6, 25, 18);
            line(H, 3, 8, 10, 16, 2);
            line(G, 3, 21, 22, 29, 14);
            gem(19, 12, 5);
          }
          case "magnetic_halberd" -> {
            poly(C, 7, 6, 14, 5, 23, 8, 26, 19, 20, 25, 21, 13, 17, 10);
            line(H, 3, 14, 17, 27, 4);
            poly(L, 19, 7, 30, 1, 25, 11);
            gem(20, 11, 4);
          }
          case "philosopher_pickaxe" -> {
            line(T, 5, 7, 3, 16, 5, 25, 14, 28, 24);
            line(C, 3, 7, 3, 16, 5, 25, 14, 28, 24);
            line(L, 1, 7, 2, 16, 4, 26, 14);
            gem(20, 9, 4);
          }
          case "sylvan_hatchet" -> {
            poly(T, 12, 3, 22, 6, 28, 11, 29, 20, 24, 24, 13, 15);
            poly(C, 21, 9, 28, 12, 28, 20, 24, 23, 18, 17);
            line(L, 2, 19, 18, 24, 22, 28, 19);
            gem(19, 10, 4);
          }
        }
      }
    }
  }

  public static void main(String[] args) throws Exception {
    File dir = new File("build/generated/arcana/assets/ars_magna/textures/item");
    dir.mkdirs();
    for (String f : new File("build/generated/arcana/assets/ars_magna/models/item").list()) {
      String name = f.replace(".json", "");
      var im = new BufferedImage(32, 32, BufferedImage.TYPE_INT_ARGB);
      g = im.createGraphics();
      draw(name);
      g.dispose();
      var result = new BufferedImage(32, 32, BufferedImage.TYPE_INT_ARGB);
      g = result.createGraphics();
      for (int x = 0; x < 32; x++)
        for (int y = 0; y < 32; y++)
          if (im.getRGB(x, y) != 0) {
            g.setColor(new Color(K));
            g.fillRect(x - 1, y - 1, 3, 3);
          }
      g.drawImage(im, 0, 0, null);
      g.dispose();
      ImageIO.write(result, "png", new File(dir, name + ".png"));
    }
  }
}
