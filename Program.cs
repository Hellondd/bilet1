using Microsoft.OpenApi.Models;

var builder = WebApplication.CreateBuilder(args);
builder.Services.AddSingleton<NoteStore>();
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen(options =>
    options.SwaggerDoc("v1", new OpenApiInfo { Title = "API заметок", Version = "v1" }));
builder.Services.Configure<RouteHandlerOptions>(options => options.ThrowOnBadRequest = true);

var app = builder.Build();
app.UseDefaultFiles();
app.UseStaticFiles();
app.UseSwagger();
app.UseSwaggerUI();

app.Use(async (context, next) =>
{
    try
    {
        await next(context);
    }
    catch (BadHttpRequestException error) when (error.StatusCode == 400)
    {
        await Results.Problem(statusCode: 400, title: "Некорректный запрос",
            detail: error.Message).ExecuteAsync(context);
    }
});

var notes = app.MapGroup("/notes").WithTags("Заметки");
notes.MapGet("", (bool? pinned, NoteStore store) => store.List(pinned))
    .WithSummary("Список заметок с необязательным фильтром по закреплению")
    .ProducesProblem(400);

notes.MapGet("/{id}", (Guid id, NoteStore store) =>
    store.Find(id) is Note note ? Results.Ok(note) : Results.NotFound())
    .WithSummary("Получить заметку")
    .Produces<Note>().Produces(404).ProducesProblem(400);

notes.MapPost("", (NoteRequest request, NoteStore store) =>
{
    if (request.Validate() is IResult error) return error;
    var note = store.Create(request);
    return Results.Created($"/notes/{note.Id}", note);
})
    .WithSummary("Создать заметку")
    .Produces<Note>(201).ProducesValidationProblem();

notes.MapPut("/{id}", (Guid id, NoteRequest request, NoteStore store) =>
{
    if (request.Validate() is IResult error) return error;
    return store.Update(id, request) is Note note ? Results.Ok(note) : Results.NotFound();
})
    .WithSummary("Заменить редактируемые поля заметки")
    .Produces<Note>().Produces(404).ProducesValidationProblem();

notes.MapDelete("/{id}", (Guid id, NoteStore store) =>
    store.Delete(id) ? Results.NoContent() : Results.NotFound())
    .WithSummary("Удалить заметку")
    .Produces(204).Produces(404).ProducesProblem(400);

app.Run();
