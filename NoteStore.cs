public sealed class NoteStore
{
    private readonly Dictionary<Guid, Note> notes = new();
    private readonly object sync = new();

    public Note[] List(bool? pinned)
    {
        lock (sync)
        {
            return notes.Values.Where(note => pinned is null || note.IsPinned == pinned).ToArray();
        }
    }

    public Note? Find(Guid id)
    {
        lock (sync)
        {
            return notes.GetValueOrDefault(id);
        }
    }

    public Note Create(NoteRequest request)
    {
        var note = new Note(Guid.NewGuid(), request.Title!, request.Content ?? "",
            DateTime.UtcNow, request.IsPinned);
        lock (sync)
        {
            notes.Add(note.Id, note);
        }
        return note;
    }

    public Note? Update(Guid id, NoteRequest request)
    {
        lock (sync)
        {
            if (!notes.TryGetValue(id, out var existing))
                return null;

            var updated = existing with
            {
                Title = request.Title!,
                Content = request.Content ?? "",
                IsPinned = request.IsPinned
            };
            notes[id] = updated;
            return updated;
        }
    }

    public bool Delete(Guid id)
    {
        lock (sync)
        {
            return notes.Remove(id);
        }
    }
}
