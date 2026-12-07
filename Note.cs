using System.ComponentModel.DataAnnotations;

public sealed record Note(Guid Id, string Title, string Content, DateTime CreatedAt, bool IsPinned);

public sealed record NoteRequest(
    [property: Required, MaxLength(100)] string? Title,
    string? Content = "",
    bool IsPinned = false)
{
    public IResult? Validate()
    {
        var error = string.IsNullOrWhiteSpace(Title)
            ? "Укажите непустой заголовок."
            : Title.Length > 100 ? "Заголовок должен содержать не более 100 символов." : null;

        return error is null ? null : Results.ValidationProblem(
            new Dictionary<string, string[]> { ["title"] = [error] });
    }
}
