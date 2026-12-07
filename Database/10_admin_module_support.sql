-- Administration, Disputes & Reporting Module support objects
-- PUSL2019 Coursework: AI Freelancing Platform
-- Database: NeuroLanceHubDB

USE NeuroLanceHubDB;
GO

-- Lookup for all AdminUsers roles during backend sign-in
CREATE OR ALTER PROCEDURE dbo.usp_AdminLoginAccount
    @Email VARCHAR(100)
AS
BEGIN
    SET NOCOUNT ON;

    SELECT
        AdminID AS AccountID,
        FullName,
        Email,
        Password,
        Role AS AdminRole
    FROM dbo.AdminUsers
    WHERE LOWER(Email) = LOWER(@Email);
END;
GO

CREATE OR ALTER VIEW dbo.vw_AdminPlatformOverview
AS
    SELECT
        (SELECT COUNT_BIG(*) FROM dbo.Freelancers) AS TotalFreelancers,
        (SELECT COUNT_BIG(*) FROM dbo.Freelancers WHERE Availability = 'Available') AS AvailableFreelancers,
        (SELECT COUNT_BIG(*) FROM dbo.Clients) AS TotalClients,
        (SELECT COUNT_BIG(*) FROM dbo.AdminUsers) AS TotalAdmins,
        (SELECT COUNT_BIG(*) FROM dbo.SkillCategories) AS TotalCategories,
        (SELECT COUNT_BIG(*) FROM dbo.AISkills) AS TotalSkills,
        (SELECT COUNT_BIG(*) FROM dbo.AIServices) AS TotalServices,
        (SELECT COUNT_BIG(*) FROM dbo.Projects) AS TotalProjects,
        (SELECT COUNT_BIG(*) FROM dbo.Projects WHERE ProjectStatus = 'Open') AS OpenProjects,
        (SELECT COUNT_BIG(*) FROM dbo.Projects WHERE ProjectStatus = 'In Progress') AS InProgressProjects,
        (SELECT COUNT_BIG(*) FROM dbo.Projects WHERE ProjectStatus = 'Completed') AS CompletedProjects,
        (SELECT COUNT_BIG(*) FROM dbo.Proposals) AS TotalProposals,
        (SELECT COUNT_BIG(*) FROM dbo.Proposals WHERE ProposalStatus = 'Pending') AS PendingProposals,
        (SELECT COUNT_BIG(*) FROM dbo.ProjectAssignments) AS TotalAssignments,
        (SELECT COUNT_BIG(*) FROM dbo.PlatformDisputes WHERE DisputeStatus IN ('Open', 'Under Investigation')) AS ActiveDisputes,
        (SELECT COUNT_BIG(*) FROM dbo.PlatformDisputes WHERE DisputeStatus = 'Resolved') AS ResolvedDisputes,
        (SELECT COALESCE(SUM(GrossAmount), 0.00) FROM dbo.Payments WHERE PaymentStatus = 'Released') AS ReleasedGrossVolume,
        (SELECT COALESCE(SUM(PlatformFee), 0.00) FROM dbo.Payments WHERE PaymentStatus = 'Released') AS RecognizedCommission,
        (SELECT COALESCE(SUM(GrossAmount), 0.00) FROM dbo.Payments WHERE PaymentStatus IN ('Pending', 'Held in Escrow', 'Disputed')) AS EscrowAndOpenVolume;
GO

CREATE OR ALTER VIEW dbo.vw_AdminFreelancers
AS
    SELECT
        f.FreelancerID,
        f.FullName,
        f.Email,
        f.Title,
        f.HourlyRate,
        f.ExperienceYears,
        f.Country,
        f.TotalEarnings,
        f.AverageRating,
        f.CompletedProjects,
        f.Availability,
        f.CreatedAt
    FROM dbo.Freelancers AS f;
GO

CREATE OR ALTER VIEW dbo.vw_AdminClients
AS
    SELECT
        c.ClientID,
        c.FullName,
        c.Email,
        c.CompanyName,
        c.Industry,
        c.Country,
        c.ContactNumber,
        c.TotalSpent,
        c.ClientRating,
        c.CreatedAt,
        COUNT(p.ProjectID) AS ProjectCount
    FROM dbo.Clients AS c
    LEFT JOIN dbo.Projects AS p ON p.ClientID = c.ClientID
    GROUP BY
        c.ClientID, c.FullName, c.Email, c.CompanyName, c.Industry,
        c.Country, c.ContactNumber, c.TotalSpent, c.ClientRating, c.CreatedAt;
GO

CREATE OR ALTER VIEW dbo.vw_AdminUsersSummary
AS
    SELECT
        AdminID,
        FullName,
        Email,
        Role,
        CreatedAt
    FROM dbo.AdminUsers;
GO

CREATE OR ALTER VIEW dbo.vw_AdminCategoriesAndSkills
AS
    SELECT
        c.CategoryID,
        c.CategoryName,
        c.Description AS CategoryDescription,
        s.SkillID,
        s.SkillName,
        s.Description AS SkillDescription
    FROM dbo.SkillCategories AS c
    LEFT JOIN dbo.AISkills AS s ON s.CategoryID = c.CategoryID;
GO

CREATE OR ALTER VIEW dbo.vw_AdminProposalMonitor
AS
    SELECT
        pr.ProposalID,
        pr.ProjectID,
        p.Title AS ProjectTitle,
        p.ProjectStatus,
        c.ClientID,
        c.FullName AS ClientName,
        pr.FreelancerID,
        f.FullName AS FreelancerName,
        pr.BidAmount,
        pr.EstimatedDays,
        pr.ProposalStatus,
        pr.SubmittedAt
    FROM dbo.Proposals AS pr
    INNER JOIN dbo.Projects AS p ON p.ProjectID = pr.ProjectID
    INNER JOIN dbo.Clients AS c ON c.ClientID = p.ClientID
    INNER JOIN dbo.Freelancers AS f ON f.FreelancerID = pr.FreelancerID;
GO

CREATE OR ALTER VIEW dbo.vw_AdminDisputeQueue
AS
    SELECT
        d.DisputeID,
        d.AssignmentID,
        pa.ProjectID,
        p.Title AS ProjectTitle,
        pa.ClientID,
        c.FullName AS ClientName,
        pa.FreelancerID,
        f.FullName AS FreelancerName,
        d.RaisedByID,
        d.RaisedByType,
        d.Reason,
        d.Description,
        d.DisputeStatus,
        d.ResolutionNotes,
        d.ResolvedByAdminID,
        a.FullName AS ResolvedByAdminName,
        d.CreatedAt,
        d.ResolvedAt
    FROM dbo.PlatformDisputes AS d
    INNER JOIN dbo.ProjectAssignments AS pa ON pa.AssignmentID = d.AssignmentID
    INNER JOIN dbo.Projects AS p ON p.ProjectID = pa.ProjectID
    INNER JOIN dbo.Clients AS c ON c.ClientID = pa.ClientID
    INNER JOIN dbo.Freelancers AS f ON f.FreelancerID = pa.FreelancerID
    LEFT JOIN dbo.AdminUsers AS a ON a.AdminID = d.ResolvedByAdminID;
GO

CREATE OR ALTER PROCEDURE dbo.usp_AdminSetFreelancerAvailability
    @FreelancerID INT,
    @Availability VARCHAR(20)
AS
BEGIN
    SET NOCOUNT ON;

    IF @Availability NOT IN ('Available', 'Busy', 'Unavailable')
        THROW 51501, 'Invalid availability status.', 1;

    UPDATE dbo.Freelancers
    SET Availability = @Availability
    WHERE FreelancerID = @FreelancerID;

    IF @@ROWCOUNT = 0
        THROW 51502, 'Freelancer was not found.', 1;
END;
GO

CREATE OR ALTER PROCEDURE dbo.usp_AdminUpsertSkillCategory
    @CategoryID INT = NULL,
    @CategoryName VARCHAR(50),
    @Description VARCHAR(255) = NULL,
    @ResultCategoryID INT OUTPUT
AS
BEGIN
    SET NOCOUNT ON;

    IF LTRIM(RTRIM(COALESCE(@CategoryName, ''))) = ''
        THROW 51503, 'Category name is required.', 1;

    IF @CategoryID IS NULL
    BEGIN
        INSERT INTO dbo.SkillCategories (CategoryName, Description)
        VALUES (LTRIM(RTRIM(@CategoryName)), NULLIF(LTRIM(RTRIM(@Description)), ''));

        SET @ResultCategoryID = CONVERT(INT, SCOPE_IDENTITY());
    END
    ELSE
    BEGIN
        UPDATE dbo.SkillCategories
        SET CategoryName = LTRIM(RTRIM(@CategoryName)),
            Description = NULLIF(LTRIM(RTRIM(@Description)), '')
        WHERE CategoryID = @CategoryID;

        IF @@ROWCOUNT = 0
            THROW 51504, 'Skill category was not found.', 1;

        SET @ResultCategoryID = @CategoryID;
    END;
END;
GO

CREATE OR ALTER PROCEDURE dbo.usp_AdminUpsertAISkill
    @SkillID INT = NULL,
    @CategoryID INT,
    @SkillName VARCHAR(80),
    @Description VARCHAR(255) = NULL,
    @ResultSkillID INT OUTPUT
AS
BEGIN
    SET NOCOUNT ON;

    IF LTRIM(RTRIM(COALESCE(@SkillName, ''))) = ''
        THROW 51505, 'Skill name is required.', 1;

    IF NOT EXISTS (SELECT 1 FROM dbo.SkillCategories WHERE CategoryID = @CategoryID)
        THROW 51506, 'Selected skill category does not exist.', 1;

    IF @SkillID IS NULL
    BEGIN
        INSERT INTO dbo.AISkills (CategoryID, SkillName, Description)
        VALUES (@CategoryID, LTRIM(RTRIM(@SkillName)), NULLIF(LTRIM(RTRIM(@Description)), ''));

        SET @ResultSkillID = CONVERT(INT, SCOPE_IDENTITY());
    END
    ELSE
    BEGIN
        UPDATE dbo.AISkills
        SET CategoryID = @CategoryID,
            SkillName = LTRIM(RTRIM(@SkillName)),
            Description = NULLIF(LTRIM(RTRIM(@Description)), '')
        WHERE SkillID = @SkillID;

        IF @@ROWCOUNT = 0
            THROW 51507, 'AI skill was not found.', 1;

        SET @ResultSkillID = @SkillID;
    END;
END;
GO

CREATE OR ALTER PROCEDURE dbo.usp_AdminUpdateProjectStatus
    @ProjectID INT,
    @ProjectStatus VARCHAR(20)
AS
BEGIN
    SET NOCOUNT ON;

    IF @ProjectStatus NOT IN ('Open', 'Assigned', 'In Progress', 'Completed', 'Cancelled')
        THROW 51508, 'Invalid project status.', 1;

    UPDATE dbo.Projects
    SET ProjectStatus = @ProjectStatus
    WHERE ProjectID = @ProjectID;

    IF @@ROWCOUNT = 0
        THROW 51509, 'Project was not found.', 1;
END;
GO

CREATE OR ALTER PROCEDURE dbo.usp_AdminResolveDispute
    @DisputeID INT,
    @DisputeStatus VARCHAR(20),
    @ResolutionNotes VARCHAR(MAX),
    @AdminID INT
AS
BEGIN
    SET NOCOUNT ON;

    IF @DisputeStatus NOT IN ('Open', 'Under Investigation', 'Resolved', 'Dismissed')
        THROW 51510, 'Invalid dispute status.', 1;

    IF NOT EXISTS (SELECT 1 FROM dbo.AdminUsers WHERE AdminID = @AdminID)
        THROW 51511, 'Administrator account was not found.', 1;

    IF @DisputeStatus IN ('Resolved', 'Dismissed')
       AND LTRIM(RTRIM(COALESCE(@ResolutionNotes, ''))) = ''
        THROW 51512, 'Resolution notes are required when resolving or dismissing a dispute.', 1;

    UPDATE dbo.PlatformDisputes
    SET DisputeStatus = @DisputeStatus,
        ResolutionNotes = NULLIF(LTRIM(RTRIM(@ResolutionNotes)), ''),
        ResolvedByAdminID = CASE
            WHEN @DisputeStatus IN ('Resolved', 'Dismissed') THEN @AdminID
            ELSE ResolvedByAdminID
        END,
        ResolvedAt = CASE
            WHEN @DisputeStatus IN ('Resolved', 'Dismissed') THEN GETDATE()
            ELSE NULL
        END
    WHERE DisputeID = @DisputeID;

    IF @@ROWCOUNT = 0
        THROW 51513, 'Dispute ticket was not found.', 1;
END;
GO

CREATE OR ALTER PROCEDURE dbo.usp_AdminReportServicesByCategory
AS
BEGIN
    SET NOCOUNT ON;

    SELECT
        c.CategoryID,
        c.CategoryName,
        COUNT(DISTINCT s.SkillID) AS SkillCount,
        COUNT(DISTINCT srv.ServiceID) AS ServiceCount,
        COALESCE(MIN(srv.Price), 0.00) AS MinServicePrice,
        COALESCE(AVG(srv.Price), 0.00) AS AvgServicePrice,
        COALESCE(MAX(srv.Price), 0.00) AS MaxServicePrice
    FROM dbo.SkillCategories AS c
    LEFT JOIN dbo.AISkills AS s ON s.CategoryID = c.CategoryID
    LEFT JOIN dbo.AIServices AS srv ON srv.CategoryID = c.CategoryID
    GROUP BY c.CategoryID, c.CategoryName
    ORDER BY ServiceCount DESC, c.CategoryName;
END;
GO

CREATE OR ALTER PROCEDURE dbo.usp_AdminCreateAdminUser
    @FullName VARCHAR(100),
    @Email VARCHAR(100),
    @PasswordHash VARCHAR(255),
    @Role VARCHAR(50),
    @NewAdminID INT OUTPUT
AS
BEGIN
    SET NOCOUNT ON;

    IF @Role NOT IN ('Administrator', 'Platform Manager', 'Dispute Officer', 'Decision Maker')
        THROW 51514, 'Invalid administrator role.', 1;

    INSERT INTO dbo.AdminUsers (FullName, Email, Password, Role)
    VALUES (LTRIM(RTRIM(@FullName)), LOWER(LTRIM(RTRIM(@Email))), @PasswordHash, @Role);

    SET @NewAdminID = CONVERT(INT, SCOPE_IDENTITY());
END;
GO

-- Least-privilege database role for administration views and procedures
IF DATABASE_PRINCIPAL_ID(N'NeuroHireAdminAppRole') IS NULL
    EXEC(N'CREATE ROLE NeuroHireAdminAppRole AUTHORIZATION dbo;');
GO

GRANT SELECT ON OBJECT::dbo.vw_AdminPlatformOverview TO NeuroHireAdminAppRole;
GRANT SELECT ON OBJECT::dbo.vw_AdminFreelancers TO NeuroHireAdminAppRole;
GRANT SELECT ON OBJECT::dbo.vw_AdminClients TO NeuroHireAdminAppRole;
GRANT SELECT ON OBJECT::dbo.vw_AdminUsersSummary TO NeuroHireAdminAppRole;
GRANT SELECT ON OBJECT::dbo.vw_AdminCategoriesAndSkills TO NeuroHireAdminAppRole;
GRANT SELECT ON OBJECT::dbo.vw_AdminProposalMonitor TO NeuroHireAdminAppRole;
GRANT SELECT ON OBJECT::dbo.vw_AdminDisputeQueue TO NeuroHireAdminAppRole;
GRANT SELECT ON OBJECT::dbo.vw_ClientProjectSummary TO NeuroHireAdminAppRole;
GRANT SELECT ON OBJECT::dbo.vw_FreelancerProjectSummary TO NeuroHireAdminAppRole;
GRANT SELECT ON OBJECT::dbo.vw_ProjectPaymentSummary TO NeuroHireAdminAppRole;

GRANT EXECUTE ON OBJECT::dbo.usp_AdminLoginAccount TO NeuroHireAdminAppRole;
GRANT EXECUTE ON OBJECT::dbo.usp_AdminSetFreelancerAvailability TO NeuroHireAdminAppRole;
GRANT EXECUTE ON OBJECT::dbo.usp_AdminUpsertSkillCategory TO NeuroHireAdminAppRole;
GRANT EXECUTE ON OBJECT::dbo.usp_AdminUpsertAISkill TO NeuroHireAdminAppRole;
GRANT EXECUTE ON OBJECT::dbo.usp_AdminUpdateProjectStatus TO NeuroHireAdminAppRole;
GRANT EXECUTE ON OBJECT::dbo.usp_AdminResolveDispute TO NeuroHireAdminAppRole;
GRANT EXECUTE ON OBJECT::dbo.usp_AdminReportServicesByCategory TO NeuroHireAdminAppRole;
GRANT EXECUTE ON OBJECT::dbo.usp_AdminCreateAdminUser TO NeuroHireAdminAppRole;
GRANT EXECUTE ON OBJECT::dbo.usp_GeneratePaymentRevenueReport TO NeuroHireAdminAppRole;
GO

IF DATABASE_PRINCIPAL_ID(N'NeuroHirePaymentReviewAppRole') IS NOT NULL
BEGIN
    GRANT SELECT ON OBJECT::dbo.vw_AdminPlatformOverview TO NeuroHirePaymentReviewAppRole;
    GRANT SELECT ON OBJECT::dbo.vw_AdminFreelancers TO NeuroHirePaymentReviewAppRole;
    GRANT SELECT ON OBJECT::dbo.vw_AdminClients TO NeuroHirePaymentReviewAppRole;
    GRANT SELECT ON OBJECT::dbo.vw_AdminUsersSummary TO NeuroHirePaymentReviewAppRole;
    GRANT SELECT ON OBJECT::dbo.vw_AdminCategoriesAndSkills TO NeuroHirePaymentReviewAppRole;
    GRANT SELECT ON OBJECT::dbo.vw_AdminProposalMonitor TO NeuroHirePaymentReviewAppRole;
    GRANT SELECT ON OBJECT::dbo.vw_AdminDisputeQueue TO NeuroHirePaymentReviewAppRole;
    GRANT SELECT ON OBJECT::dbo.vw_ClientProjectSummary TO NeuroHirePaymentReviewAppRole;
    GRANT SELECT ON OBJECT::dbo.vw_FreelancerProjectSummary TO NeuroHirePaymentReviewAppRole;

    GRANT EXECUTE ON OBJECT::dbo.usp_AdminLoginAccount TO NeuroHirePaymentReviewAppRole;
    GRANT EXECUTE ON OBJECT::dbo.usp_AdminSetFreelancerAvailability TO NeuroHirePaymentReviewAppRole;
    GRANT EXECUTE ON OBJECT::dbo.usp_AdminUpsertSkillCategory TO NeuroHirePaymentReviewAppRole;
    GRANT EXECUTE ON OBJECT::dbo.usp_AdminUpsertAISkill TO NeuroHirePaymentReviewAppRole;
    GRANT EXECUTE ON OBJECT::dbo.usp_AdminUpdateProjectStatus TO NeuroHirePaymentReviewAppRole;
    GRANT EXECUTE ON OBJECT::dbo.usp_AdminResolveDispute TO NeuroHirePaymentReviewAppRole;
    GRANT EXECUTE ON OBJECT::dbo.usp_AdminReportServicesByCategory TO NeuroHirePaymentReviewAppRole;
    GRANT EXECUTE ON OBJECT::dbo.usp_AdminCreateAdminUser TO NeuroHirePaymentReviewAppRole;
END;
GO
