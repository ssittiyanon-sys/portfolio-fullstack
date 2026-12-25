USE PortfolioDB;
GO

-- =============================================
-- 1. Seed ข้อมูล 4 ระดับ (Roles)
-- =============================================
IF NOT EXISTS (SELECT 1 FROM Roles)
BEGIN
    INSERT INTO Roles (RoleKey, RoleNameEn, RoleNameTh, TierLevel, Description)
    VALUES
    ('admin',     'System Admin (Dev)', N'ผู้ดูแลระบบ (Dev)', 100, 'Full system access, schema & user management'),
    ('executive', 'Executive',          N'ผู้บริหาร',          75,  'View analytics, publish & approve sections'),
    ('manager',   'Manager',            N'หัวหน้างาน',         50,  'Manage projects, review and edit content'),
    ('operator',  'Operator',           N'ผู้ปฏิบัติการ',       25,  'Create and edit draft items');
END
GO

-- =============================================
-- 2. Seed ข้อมูล Users ตัวอย่างครบทั้ง 4 ระดับ
-- (รหัสผ่านตัวอย่างคือ 'Pass@1234' -> เปลี่ยนเป็น BCrypt Hash จริงก่อนขึ้นระบบ)
-- =============================================
IF NOT EXISTS (SELECT 1 FROM Users)
BEGIN
    INSERT INTO Users (Username, PasswordHash, FullName, RoleId)
    VALUES
    ('dev_admin', '$2a$11$exampleHashForAdmin...',     N'Admin Developer', (SELECT Id FROM Roles WHERE RoleKey = 'admin')),
    ('exec_01',   '$2a$11$exampleHashForExecutive...', N'Executive User',  (SELECT Id FROM Roles WHERE RoleKey = 'executive')),
    ('mgr_01',    '$2a$11$exampleHashForManager...',   N'Manager User',    (SELECT Id FROM Roles WHERE RoleKey = 'manager')),
    ('op_01',     '$2a$11$exampleHashForOperator...',  N'Operator User',   (SELECT Id FROM Roles WHERE RoleKey = 'operator'));
END
GO

-- =============================================
-- 3. Seed โครงสร้างหน้าเว็บ (PageSections)
-- =============================================
IF NOT EXISTS (SELECT 1 FROM PageSections)
BEGIN
    INSERT INTO PageSections (SectionKey, TitleEn, TitleTh, ContentJson, SortOrder, IsVisible)
    VALUES
    (
        'hero',
        '3D Artist & Full-Stack Developer',
        N'ศิลปิน 3D และนักพัฒนาซอฟต์แวร์ Full-Stack',
        N'{"subtitleEn": "Bridging visual art and software engineering.", "subtitleTh": "ผสานงานศิลปะ 3 มิติเข้ากับวิศวกรรมซอฟต์แวร์"}',
        1,
        1
    ),
    (
        'works',
        'Selected Works',
        N'ผลงานคัดสรร',
        N'{"showFilter": true}',
        2,
        1
    ),
    (
        'contact',
        'Get In Touch',
        N'ติดต่องาน',
        N'{"email": "contact@example.com", "github": "https://github.com/ssittiyanon-sys"}',
        3,
        1
    );
END
GO

-- =============================================
-- 4. Seed ผลงานตัวอย่างฝั่ง Art และ Dev (Projects)
-- =============================================
IF NOT EXISTS (SELECT 1 FROM Projects)
BEGIN
    INSERT INTO Projects (Category, TitleEn, TitleTh, DescriptionEn, DescriptionTh, ThumbnailUrl, ProjectUrl, Tags, SortOrder, IsVisible)
    VALUES
    (
        'art',
        'Gothic Warrior 3D Character',
        N'โมเดลตัวละคร 3D นักรบโกธิค',
        'High-poly sculpt in ZBrush, retopology in Blender, and PBR texturing in Substance Painter.',
        N'ปั้นโมเดลความละเอียดสูงด้วย ZBrush ทำ Retopology ใน Blender และลงพื้นผิว PBR ด้วย Substance Painter',
        'assets/art-warrior.jpg',
        'https://artstation.com/',
        'ZBrush,Blender,Substance Painter',
        1,
        1
    ),
    (
        'dev',
        'Factory 4.0 Telemetry API',
        N'ระบบ API ติดตามสถานะเครื่องจักร Factory 4.0',
        'ASP.NET Core Web API with Dapper and SQL Server for real-time machine health monitoring.',
        N'ระบบหลังบ้าน ASP.NET Core Web API ร่วมกับ Dapper และ SQL Server สำหรับติดตามสุขภาพเครื่องจักรแบบเรียลไทม์',
        'assets/dev-factory.jpg',
        'https://github.com/ssittiyanon-sys',
        'C#,ASP.NET Core,Dapper,SQL Server',
        1,
        1
    );
END
GO