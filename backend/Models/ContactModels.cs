namespace PortfolioApi.Models;

public record ContactDto(
    string ClientName,
    string ClientEmail,
    string JobType,
    DateTime? Deadline,
    int Budget,
    string? Brief
);