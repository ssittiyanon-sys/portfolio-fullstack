namespace PortfolioApi.Models;

public record ProjectDto(
    string Category,
    string TitleEn,
    string TitleTh,
    string? DescriptionEn,
    string? DescriptionTh,
    string? ThumbnailUrl,
    string? ProjectUrl,
    string? Tags,
    int SortOrder = 0,
    bool IsVisible = true,
    string? ContentBlocksJson = null
);