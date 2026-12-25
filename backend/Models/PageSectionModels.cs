namespace PortfolioApi.Models;

public record PageSectionDto(
    string SectionKey,
    string TitleEn,
    string TitleTh,
    string? ContentJson,
    int SortOrder = 0,
    bool IsVisible = true
);