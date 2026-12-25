USE PortfolioDB
GO

SELECT * FROM dbo.Users

SELECT Id, SectionKey, IsVisible FROM PageSections;


UPDATE PageSections
SET TitleTh = N'Creative Manager, <span class="text-accent">3D Artist</span> &amp; Software Developer',
    ContentJson = N'{"badgeTh":"พร้อมรับงาน Artist และ Developer","subtitleTh":"..."}',
    UpdatedAt = SYSUTCDATETIME()
WHERE SectionKey = 'hero';

UPDATE PageSections
SET TitleTh = N'Creative Manager, <span class="text-accent">3D Artist</span> &amp; Software Developer',
    TitleEn = N'Creative Manager, <span class="text-accent">3D Artist</span> &amp; Software Developer',
    ContentJson = N'{"badgeTh":"พร้อมรับงาน Artist และ Developer","badgeEn":"Available for Art & Dev","subtitleTh":"พอร์ตโฟลิโองาน Art & Dev","subtitleEn":"Art & Dev Portfolio"}',
    UpdatedAt = SYSUTCDATETIME()
WHERE SectionKey = 'hero';

UPDATE PageSections
SET TitleTh = N'Creative Manager, <span class="text-accent">3D Artist</span> &amp; Software Developer',
    UpdatedAt = SYSUTCDATETIME()
WHERE SectionKey = 'hero';


IF COL_LENGTH('Projects', 'ContentBlocksJson') IS NULL
BEGIN
    ALTER TABLE Projects
    ADD ContentBlocksJson NVARCHAR(MAX) NULL;
END;