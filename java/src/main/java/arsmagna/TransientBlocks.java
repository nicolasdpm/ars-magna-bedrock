package arsmagna;

import java.util.*;
import net.minecraft.core.*;
import net.minecraft.core.registries.Registries;
import net.minecraft.nbt.*;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.level.saveddata.SavedData;

final class TransientBlocks extends SavedData {
  record Change(BlockState before, BlockState after, long until) {}

  final Map<BlockPos, Change> changes = new HashMap<>();

  static TransientBlocks in(ServerLevel level) {
    return level
        .getDataStorage()
        .computeIfAbsent(
            new Factory<>(TransientBlocks::new, TransientBlocks::read), "ars_magna_blocks");
  }

  static TransientBlocks read(CompoundTag tag, HolderLookup.Provider lookup) {
    var data = new TransientBlocks();
    var blocks = lookup.lookupOrThrow(Registries.BLOCK);
    for (Tag t : tag.getList("changes", Tag.TAG_COMPOUND)) {
      CompoundTag entry = (CompoundTag) t;
      data.changes.put(
          BlockPos.of(entry.getLong("pos")),
          new Change(
              NbtUtils.readBlockState(blocks, entry.getCompound("old")),
              NbtUtils.readBlockState(blocks, entry.getCompound("new")),
              entry.getLong("expires")));
    }
    return data;
  }

  public CompoundTag save(CompoundTag tag, HolderLookup.Provider lookup) {
    ListTag list = new ListTag();
    changes.forEach(
        (pos, c) -> {
          CompoundTag t = new CompoundTag();
          t.putLong("pos", pos.asLong());
          t.putLong("expires", c.until);
          t.put("old", NbtUtils.writeBlockState(c.before));
          t.put("new", NbtUtils.writeBlockState(c.after));
          list.add(t);
        });
    tag.put("changes", list);
    return tag;
  }

  void add(ServerLevel l, BlockPos at, BlockState before, int ticks) {
    Change c = changes.get(at);
    changes.put(
        at.immutable(),
        new Change(
            c != null && c.after == before ? c.before : before,
            l.getBlockState(at),
            l.getGameTime() + ticks));
    setDirty();
  }

  void tick(ServerLevel l) {
    if (changes.isEmpty()) return;
    int restored = 0;
    for (var iter = changes.entrySet().iterator(); iter.hasNext() && restored < 128; ) {
      var e = iter.next();
      var pos = e.getKey();
      var c = e.getValue();
      if (l.getGameTime() < c.until || !l.hasChunkAt(pos)) continue;
      if (l.getBlockState(pos) == c.after && !c.after.hasBlockEntity())
        l.setBlockAndUpdate(pos, c.before);
      iter.remove();
      setDirty();
      restored++;
    }
  }
}
