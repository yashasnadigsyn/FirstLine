import { useEffect, useState, useCallback } from "react";
import { Button } from "@/components/ui/button";
import {
  getKnowledge,
  createKnowledgeEntry,
  updateKnowledgeEntry,
  deleteKnowledgeEntry,
  reindexKnowledge,
  getRooms,
  createRoom,
  updateRoom,
  deleteRoom,
} from "@/api/endpoints";
import type { KnowledgeBaseEntry, RoomType } from "@firstline/shared";
import {
  BookOpen,
  Home,
  Plus,
  Pencil,
  Trash2,
  RefreshCw,
  Filter,
  ChevronDown,
  X,
  Search,
} from "lucide-react";

type Tab = "entries" | "rooms";

export default function Knowledge() {
  const [activeTab, setActiveTab] = useState<Tab>("entries");

  return (
    <div className="p-6">
      <div className="mb-6">
        <h1 className="text-2xl font-bold tracking-tight">Knowledge Base</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Manage room types, policies, and FAQs
        </p>
      </div>

      <div className="flex gap-1 border-b mb-6">
        <TabButton
          active={activeTab === "entries"}
          onClick={() => setActiveTab("entries")}
          icon={<BookOpen className="h-4 w-4" />}
          label="Knowledge Entries"
        />
        <TabButton
          active={activeTab === "rooms"}
          onClick={() => setActiveTab("rooms")}
          icon={<Home className="h-4 w-4" />}
          label="Room Types"
        />
      </div>

      {activeTab === "entries" ? <KnowledgeEntriesTab /> : <RoomTypesTab />}
    </div>
  );
}

function TabButton({
  active,
  onClick,
  icon,
  label,
}: {
  active: boolean;
  onClick: () => void;
  icon: React.ReactNode;
  label: string;
}) {
  return (
    <button
      onClick={onClick}
      className={`inline-flex items-center gap-2 px-4 py-2 text-sm font-medium border-b-2 transition-colors ${
        active
          ? "border-primary text-foreground"
          : "border-transparent text-muted-foreground hover:text-foreground hover:border-border"
      }`}
    >
      {icon}
      {label}
    </button>
  );
}

// ============================================================
// Knowledge Entries Tab
// ============================================================

function KnowledgeEntriesTab() {
  const [entries, setEntries] = useState<KnowledgeBaseEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [categoryFilter, setCategoryFilter] = useState<string>("");
  const [searchQuery, setSearchQuery] = useState("");
  const [modal, setModal] = useState<{
    mode: "add" | "edit";
    entry?: KnowledgeBaseEntry;
  } | null>(null);
  const [reindexing, setReindexing] = useState(false);

  const fetchEntries = useCallback(async () => {
    try {
      const params: Record<string, string> = {};
      if (categoryFilter) params.category = categoryFilter;
      const data = await getKnowledge(
        Object.keys(params).length > 0 ? params : undefined,
      );
      setEntries(data);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load entries");
    } finally {
      setLoading(false);
    }
  }, [categoryFilter]);

  useEffect(() => {
    fetchEntries();
  }, [fetchEntries]);

  const filteredEntries = searchQuery
    ? entries.filter(
        (e) =>
          e.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
          e.content.toLowerCase().includes(searchQuery.toLowerCase()),
      )
    : entries;

  const handleDelete = async (id: string) => {
    if (!confirm("Delete this entry? This cannot be undone.")) return;
    try {
      await deleteKnowledgeEntry(id);
      setEntries((prev) => prev.filter((e) => e.id !== id));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete entry");
    }
  };

  const handleReindex = async () => {
    setReindexing(true);
    try {
      const result = await reindexKnowledge(
        categoryFilter || undefined,
      );
      alert(`Re-indexed ${result.reindexed} entries.`);
      await fetchEntries();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Re-index failed");
    } finally {
      setReindexing(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="text-muted-foreground">Loading entries...</div>
      </div>
    );
  }

  if (error && entries.length === 0) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="text-destructive">{error}</div>
      </div>
    );
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <div className="relative">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <input
              type="text"
              placeholder="Search entries..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="h-9 w-64 rounded-md border border-input bg-background px-8 text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-ring"
            />
          </div>
          <FilterDropdown
            label="Category"
            value={categoryFilter}
            options={[
              { label: "All Categories", value: "" },
              { label: "Property", value: "property" },
              { label: "Policy", value: "policy" },
              { label: "FAQ", value: "faq" },
            ]}
            onChange={setCategoryFilter}
          />
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={handleReindex}
            disabled={reindexing}
          >
            <RefreshCw
              className={`h-4 w-4 mr-1 ${reindexing ? "animate-spin" : ""}`}
            />
            {reindexing ? "Indexing..." : "Re-index Embeddings"}
          </Button>
          <Button size="sm" onClick={() => setModal({ mode: "add" })}>
            <Plus className="h-4 w-4 mr-1" />
            Add Entry
          </Button>
        </div>
      </div>

      {filteredEntries.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 text-muted-foreground">
          <BookOpen className="h-12 w-12 mb-3 opacity-50" />
          <p>No entries found</p>
        </div>
      ) : (
        <div className="space-y-2">
          {filteredEntries.map((entry) => (
            <EntryCard
              key={entry.id}
              entry={entry}
              onEdit={() => setModal({ mode: "edit", entry })}
              onDelete={() => handleDelete(entry.id)}
            />
          ))}
        </div>
      )}

      {modal && (
        <EntryModal
          mode={modal.mode}
          entry={modal.entry}
          onClose={() => setModal(null)}
          onSaved={() => {
            setModal(null);
            fetchEntries();
          }}
        />
      )}
    </div>
  );
}

function EntryCard({
  entry,
  onEdit,
  onDelete,
}: {
  entry: KnowledgeBaseEntry;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const categoryStyles: Record<string, string> = {
    property: "bg-blue-100 text-blue-800 border-blue-200",
    policy: "bg-purple-100 text-purple-800 border-purple-200",
    faq: "bg-green-100 text-green-800 border-green-200",
  };

  return (
    <div className="rounded-lg border bg-card p-4 hover:shadow-sm transition-shadow">
      <div className="flex items-start justify-between gap-3">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1">
            <span
              className={`inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-medium ${
                categoryStyles[entry.category] || "bg-gray-100 text-gray-600 border-gray-200"
              }`}
            >
              {entry.category}
            </span>
            <h3 className="text-sm font-medium truncate">{entry.title}</h3>
          </div>
          <p className="text-xs text-muted-foreground line-clamp-2">
            {entry.content}
          </p>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <Button variant="ghost" size="icon" className="h-8 w-8" onClick={onEdit}>
            <Pencil className="h-4 w-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8 text-destructive hover:text-destructive"
            onClick={onDelete}
          >
            <Trash2 className="h-4 w-4" />
          </Button>
        </div>
      </div>
    </div>
  );
}

function EntryModal({
  mode,
  entry,
  onClose,
  onSaved,
}: {
  mode: "add" | "edit";
  entry?: KnowledgeBaseEntry;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [title, setTitle] = useState(entry?.title ?? "");
  const [content, setContent] = useState(entry?.content ?? "");
  const [category, setCategory] = useState(entry?.category ?? "faq");
  const [metadata, setMetadata] = useState(
    entry?.metadata ? JSON.stringify(entry.metadata, null, 2) : "",
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSave = async () => {
    if (!title.trim() || !content.trim()) {
      setError("Title and content are required.");
      return;
    }

    let parsedMetadata: Record<string, unknown> | undefined;
    if (metadata.trim()) {
      try {
        parsedMetadata = JSON.parse(metadata);
      } catch {
        setError("Metadata must be valid JSON or empty.");
        return;
      }
    }

    setSaving(true);
    setError(null);

    try {
      const data: Record<string, unknown> = {
        title: title.trim(),
        content: content.trim(),
        category,
      };
      if (parsedMetadata) data.metadata = parsedMetadata;

      if (mode === "add") {
        await createKnowledgeEntry(data as Parameters<typeof createKnowledgeEntry>[0]);
      } else if (entry) {
        await updateKnowledgeEntry(entry.id, data as Parameters<typeof updateKnowledgeEntry>[1]);
      }
      onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save entry");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
      <div className="w-full max-w-lg rounded-lg border bg-background shadow-lg">
        <div className="flex items-center justify-between border-b px-5 py-3">
          <h2 className="text-lg font-semibold">
            {mode === "add" ? "Add Entry" : "Edit Entry"}
          </h2>
          <Button variant="ghost" size="icon" className="h-8 w-8" onClick={onClose}>
            <X className="h-4 w-4" />
          </Button>
        </div>
        <div className="px-5 py-4 space-y-4">
          {error && (
            <div className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
              {error}
            </div>
          )}
          <div>
            <label className="text-sm font-medium mb-1 block">Category</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as "property" | "policy" | "faq")}
              className="w-full h-9 rounded-md border border-input bg-background px-3 text-sm focus:outline-none focus:ring-1 focus:ring-ring"
            >
              <option value="property">Property</option>
              <option value="policy">Policy</option>
              <option value="faq">FAQ</option>
            </select>
          </div>
          <div>
            <label className="text-sm font-medium mb-1 block">Title</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full h-9 rounded-md border border-input bg-background px-3 text-sm focus:outline-none focus:ring-1 focus:ring-ring"
              placeholder="Entry title"
            />
          </div>
          <div>
            <label className="text-sm font-medium mb-1 block">Content</label>
            <textarea
              value={content}
              onChange={(e) => setContent(e.target.value)}
              rows={6}
              className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-ring resize-y"
              placeholder="Entry content"
            />
          </div>
          <div>
            <label className="text-sm font-medium mb-1 block">
              Metadata{" "}
              <span className="text-muted-foreground font-normal">(JSON, optional)</span>
            </label>
            <textarea
              value={metadata}
              onChange={(e) => setMetadata(e.target.value)}
              rows={3}
              className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm font-mono focus:outline-none focus:ring-1 focus:ring-ring resize-y"
              placeholder='{"key": "value"}'
            />
          </div>
        </div>
        <div className="flex justify-end gap-2 border-t px-5 py-3">
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={handleSave} disabled={saving}>
            {saving ? "Saving..." : mode === "add" ? "Create" : "Save"}
          </Button>
        </div>
      </div>
    </div>
  );
}

// ============================================================
// Room Types Tab
// ============================================================

function RoomTypesTab() {
  const [rooms, setRooms] = useState<RoomType[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [modal, setModal] = useState<{
    mode: "add" | "edit";
    room?: RoomType;
  } | null>(null);

  const fetchRooms = useCallback(async () => {
    try {
      const data = await getRooms();
      setRooms(data);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load room types");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchRooms();
  }, [fetchRooms]);

  const handleDelete = async (id: string) => {
    if (!confirm("Delete this room type? This cannot be undone.")) return;
    try {
      await deleteRoom(id);
      setRooms((prev) => prev.filter((r) => r.id !== id));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete room type");
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="text-muted-foreground">Loading room types...</div>
      </div>
    );
  }

  if (error && rooms.length === 0) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="text-destructive">{error}</div>
      </div>
    );
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <p className="text-sm text-muted-foreground">
          {rooms.length} room type{rooms.length !== 1 ? "s" : ""}
        </p>
        <Button size="sm" onClick={() => setModal({ mode: "add" })}>
          <Plus className="h-4 w-4 mr-1" />
          Add Room Type
        </Button>
      </div>

      {rooms.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 text-muted-foreground">
          <Home className="h-12 w-12 mb-3 opacity-50" />
          <p>No room types found</p>
        </div>
      ) : (
        <div className="rounded-lg border">
          <table className="w-full">
            <thead>
              <tr className="border-b bg-muted/50">
                <th className="px-4 py-3 text-left text-xs font-medium text-muted-foreground">
                  Room
                </th>
                <th className="px-4 py-3 text-left text-xs font-medium text-muted-foreground">
                  Monthly Rent
                </th>
                <th className="px-4 py-3 text-left text-xs font-medium text-muted-foreground">
                  Property
                </th>
                <th className="px-4 py-3 text-left text-xs font-medium text-muted-foreground">
                  Category
                </th>
                <th className="px-4 py-3 text-left text-xs font-medium text-muted-foreground">
                  Capacity
                </th>
                <th className="px-4 py-3 text-left text-xs font-medium text-muted-foreground">
                  Available
                </th>
                <th className="px-4 py-3 text-right text-xs font-medium text-muted-foreground">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody>
              {rooms.map((room) => (
                <RoomTypeRow
                  key={room.id}
                  room={room}
                  onEdit={() => setModal({ mode: "edit", room })}
                  onDelete={() => handleDelete(room.id)}
                />
              ))}
            </tbody>
          </table>
        </div>
      )}

      {modal && (
        <RoomTypeModal
          mode={modal.mode}
          room={modal.room}
          onClose={() => setModal(null)}
          onSaved={() => {
            setModal(null);
            fetchRooms();
          }}
        />
      )}
    </div>
  );
}

function RoomTypeRow({
  room,
  onEdit,
  onDelete,
}: {
  room: RoomType;
  onEdit: () => void;
  onDelete: () => void;
}) {
  return (
    <tr className="border-b hover:bg-accent/50 transition-colors">
      <td className="px-4 py-3">
        <div className="max-w-xs">
          <p className="text-sm font-medium truncate">{room.name}</p>
          {room.description && (
            <p className="text-xs text-muted-foreground truncate mt-0.5">
              {room.description}
            </p>
          )}
        </div>
      </td>
      <td className="px-4 py-3 text-sm">
        ₹{Number(room.monthly_rent).toLocaleString()}
      </td>
      <td className="px-4 py-3 text-sm text-muted-foreground">
        {room.property_name || "—"}
      </td>
      <td className="px-4 py-3 text-sm text-muted-foreground">
        {room.category || "—"}
      </td>
      <td className="px-4 py-3 text-sm text-muted-foreground">
        {room.capacity ?? "—"}
      </td>
      <td className="px-4 py-3">
        <span
          className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${
            room.available
              ? "bg-green-100 text-green-800"
              : "bg-red-100 text-red-800"
          }`}
        >
          {room.available ? "Yes" : "No"}
        </span>
      </td>
      <td className="px-4 py-3 text-right">
        <div className="flex items-center justify-end gap-1">
          <Button variant="ghost" size="icon" className="h-8 w-8" onClick={onEdit}>
            <Pencil className="h-4 w-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8 text-destructive hover:text-destructive"
            onClick={onDelete}
          >
            <Trash2 className="h-4 w-4" />
          </Button>
        </div>
      </td>
    </tr>
  );
}

function RoomTypeModal({
  mode,
  room,
  onClose,
  onSaved,
}: {
  mode: "add" | "edit";
  room?: RoomType;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [name, setName] = useState(room?.name ?? "");
  const [description, setDescription] = useState(room?.description ?? "");
  const [propertyName, setPropertyName] = useState(room?.property_name ?? "");
  const [propertyAddress, setPropertyAddress] = useState(room?.property_address ?? "");
  const [category, setCategory] = useState(room?.category ?? "single");
  const [monthlyRent, setMonthlyRent] = useState(room?.monthly_rent?.toString() ?? "");
  const [securityDeposit, setSecurityDeposit] = useState(room?.security_deposit?.toString() ?? "");
  const [capacity, setCapacity] = useState(room?.capacity?.toString() ?? "");
  const [amenities, setAmenities] = useState({
    wifi: room?.amenities?.wifi ?? false,
    ac: room?.amenities?.ac ?? false,
    meals: room?.amenities?.meals ?? false,
    laundry: room?.amenities?.laundry ?? false,
    housekeeping: room?.amenities?.housekeeping ?? false,
    parking: room?.amenities?.parking ?? false,
  });
  const [furnishingType, setFurnishingType] = useState(room?.furnishing_type ?? "furnished");
  const [floorArea, setFloorArea] = useState(room?.floor_area_sqft?.toString() ?? "");
  const [availableFrom, setAvailableFrom] = useState(room?.available_from ?? "");
  const [imageUrl, setImageUrl] = useState(room?.image_url ?? "");
  const [available, setAvailable] = useState(room?.available ?? true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSave = async () => {
    if (!name.trim() || !monthlyRent.trim() || !propertyName.trim()) {
      setError("Name, property name, and monthly rent are required.");
      return;
    }

    const rentNum = parseFloat(monthlyRent);
    if (isNaN(rentNum) || rentNum < 0) {
      setError("Monthly rent must be a valid positive number.");
      return;
    }

    const depositNum = securityDeposit.trim() ? parseFloat(securityDeposit) : 0;
    if (isNaN(depositNum) || depositNum < 0) {
      setError("Security deposit must be a valid positive number.");
      return;
    }

    const capacityNum = capacity.trim() ? parseInt(capacity, 10) : 0;
    if (isNaN(capacityNum) || capacityNum < 0) {
      setError("Capacity must be a valid positive number.");
      return;
    }

    const floorAreaNum = floorArea.trim() ? parseInt(floorArea, 10) : undefined;
    if (floorArea.trim() && (isNaN(floorAreaNum!) || floorAreaNum! < 0)) {
      setError("Floor area must be a valid positive number.");
      return;
    }

    setSaving(true);
    setError(null);

    try {
      const data: Record<string, unknown> = {
        name: name.trim(),
        description: description.trim() || null,
        property_name: propertyName.trim(),
        property_address: propertyAddress.trim() || null,
        category,
        monthly_rent: rentNum,
        security_deposit: depositNum,
        capacity: capacityNum,
        amenities,
        furnishing_type: furnishingType,
        floor_area_sqft: floorAreaNum ?? null,
        available_from: availableFrom.trim() || null,
        image_url: imageUrl.trim() || null,
        available,
      };

      if (mode === "add") {
        await createRoom(data as Parameters<typeof createRoom>[0]);
      } else if (room) {
        await updateRoom(room.id, data as Parameters<typeof updateRoom>[1]);
      }
      onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save room type");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
      <div className="w-full max-w-lg rounded-lg border bg-background shadow-lg max-h-[90vh] flex flex-col">
        <div className="flex items-center justify-between border-b px-5 py-3 shrink-0">
          <h2 className="text-lg font-semibold">
            {mode === "add" ? "Add Room Type" : "Edit Room Type"}
          </h2>
          <Button variant="ghost" size="icon" className="h-8 w-8" onClick={onClose}>
            <X className="h-4 w-4" />
          </Button>
        </div>
        <div className="px-5 py-4 space-y-3 overflow-y-auto">
          {error && (
            <div className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
              {error}
            </div>
          )}
          <div>
            <label className="text-sm font-medium mb-1 block">Name *</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full h-9 rounded-md border border-input bg-background px-3 text-sm focus:outline-none focus:ring-1 focus:ring-ring"
            />
          </div>
          <div>
            <label className="text-sm font-medium mb-1 block">Description</label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={2}
              className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-ring resize-y"
            />
          </div>
          <div>
            <label className="text-sm font-medium mb-1 block">Property Name *</label>
            <input
              type="text"
              value={propertyName}
              onChange={(e) => setPropertyName(e.target.value)}
              className="w-full h-9 rounded-md border border-input bg-background px-3 text-sm focus:outline-none focus:ring-1 focus:ring-ring"
              placeholder="e.g., StayNest Koramangala"
            />
          </div>
          <div>
            <label className="text-sm font-medium mb-1 block">Property Address</label>
            <input
              type="text"
              value={propertyAddress}
              onChange={(e) => setPropertyAddress(e.target.value)}
              className="w-full h-9 rounded-md border border-input bg-background px-3 text-sm focus:outline-none focus:ring-1 focus:ring-ring"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-sm font-medium mb-1 block">Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as RoomType["category"])}
                className="w-full h-9 rounded-md border border-input bg-background px-3 text-sm focus:outline-none focus:ring-1 focus:ring-ring"
              >
                <option value="single">Single</option>
                <option value="double">Double</option>
                <option value="shared">Shared</option>
                <option value="studio">Studio</option>
              </select>
            </div>
            <div>
              <label className="text-sm font-medium mb-1 block">Furnishing</label>
              <select
                value={furnishingType}
                onChange={(e) => setFurnishingType(e.target.value as RoomType["furnishing_type"])}
                className="w-full h-9 rounded-md border border-input bg-background px-3 text-sm focus:outline-none focus:ring-1 focus:ring-ring"
              >
                <option value="furnished">Furnished</option>
                <option value="semi_furnished">Semi-furnished</option>
                <option value="unfurnished">Unfurnished</option>
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-sm font-medium mb-1 block">Monthly Rent (INR) *</label>
              <input
                type="number"
                step="0.01"
                value={monthlyRent}
                onChange={(e) => setMonthlyRent(e.target.value)}
                className="w-full h-9 rounded-md border border-input bg-background px-3 text-sm focus:outline-none focus:ring-1 focus:ring-ring"
              />
            </div>
            <div>
              <label className="text-sm font-medium mb-1 block">Security Deposit (INR)</label>
              <input
                type="number"
                step="0.01"
                value={securityDeposit}
                onChange={(e) => setSecurityDeposit(e.target.value)}
                className="w-full h-9 rounded-md border border-input bg-background px-3 text-sm focus:outline-none focus:ring-1 focus:ring-ring"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-sm font-medium mb-1 block">Capacity</label>
              <input
                type="number"
                value={capacity}
                onChange={(e) => setCapacity(e.target.value)}
                className="w-full h-9 rounded-md border border-input bg-background px-3 text-sm focus:outline-none focus:ring-1 focus:ring-ring"
                placeholder="e.g., 2"
              />
            </div>
            <div>
              <label className="text-sm font-medium mb-1 block">Floor Area (sqft)</label>
              <input
                type="number"
                value={floorArea}
                onChange={(e) => setFloorArea(e.target.value)}
                className="w-full h-9 rounded-md border border-input bg-background px-3 text-sm focus:outline-none focus:ring-1 focus:ring-ring"
                placeholder="e.g., 120"
              />
            </div>
          </div>
          <div>
            <label className="text-sm font-medium mb-1 block">Available From</label>
            <input
              type="date"
              value={availableFrom}
              onChange={(e) => setAvailableFrom(e.target.value)}
              className="w-full h-9 rounded-md border border-input bg-background px-3 text-sm focus:outline-none focus:ring-1 focus:ring-ring"
            />
          </div>
          <div>
            <label className="text-sm font-medium mb-1 block">Image URL</label>
            <input
              type="text"
              value={imageUrl}
              onChange={(e) => setImageUrl(e.target.value)}
              className="w-full h-9 rounded-md border border-input bg-background px-3 text-sm focus:outline-none focus:ring-1 focus:ring-ring"
            />
          </div>
          <div>
            <label className="text-sm font-medium mb-2 block">Amenities</label>
            <div className="grid grid-cols-3 gap-3">
              {([
                { key: "wifi", label: "Wi-Fi" },
                { key: "ac", label: "AC" },
                { key: "meals", label: "Meals" },
                { key: "laundry", label: "Laundry" },
                { key: "housekeeping", label: "Housekeeping" },
                { key: "parking", label: "Parking" },
              ] as { key: keyof typeof amenities; label: string }[]).map((a) => (
                <label key={a.key} className="inline-flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={amenities[a.key]}
                    onChange={(e) =>
                      setAmenities((prev) => ({ ...prev, [a.key]: e.target.checked }))
                    }
                    className="rounded border-input"
                  />
                  {a.label}
                </label>
              ))}
            </div>
          </div>
          <div className="flex items-center gap-6">
            <label className="inline-flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={available}
                onChange={(e) => setAvailable(e.target.checked)}
                className="rounded border-input"
              />
              Available for booking
            </label>
          </div>
        </div>
        <div className="flex justify-end gap-2 border-t px-5 py-3 shrink-0">
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={handleSave} disabled={saving}>
            {saving ? "Saving..." : mode === "add" ? "Create" : "Save"}
          </Button>
        </div>
      </div>
    </div>
  );
}

function FilterDropdown({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: { label: string; value: string }[];
  onChange: (v: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const selected = options.find((o) => o.value === value);

  return (
    <div className="relative">
      <Button
        variant="outline"
        size="sm"
        onClick={() => setOpen(!open)}
        className="gap-1"
      >
        <Filter className="h-3 w-3" />
        {selected?.value ? selected.label : label}
        <ChevronDown className="h-3 w-3" />
      </Button>
      {open && (
        <div className="absolute left-0 top-9 z-50 w-48 rounded-md border bg-popover shadow-md">
          {options.map((opt) => (
            <button
              key={opt.value}
              className={`w-full px-3 py-2 text-left text-sm hover:bg-accent ${
                value === opt.value ? "font-medium" : ""
              }`}
              onClick={() => {
                onChange(opt.value);
                setOpen(false);
              }}
            >
              {opt.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
