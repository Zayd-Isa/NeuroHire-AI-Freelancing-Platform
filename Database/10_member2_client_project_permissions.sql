USE NeuroLanceHubDB;
GO


GRANT SELECT (ClientID, FullName, Email, CompanyName, Industry, Country, BillingAddress, ContactNumber)
ON OBJECT::dbo.Clients TO NeuroHirePaymentReviewAppRole;
GRANT UPDATE (FullName, CompanyName, Industry, Country, BillingAddress, ContactNumber)
ON OBJECT::dbo.Clients TO NeuroHirePaymentReviewAppRole;

GRANT SELECT, INSERT, UPDATE ON dbo.Clients TO neurohire_payment_app;


GRANT SELECT ON OBJECT::dbo.Projects TO NeuroHirePaymentReviewAppRole;
GRANT UPDATE (Title, Description, Scope, Budget, DurationWeeks, DeadlineDate)
ON OBJECT::dbo.Projects TO NeuroHirePaymentReviewAppRole;
GRANT SELECT, INSERT, DELETE ON OBJECT::dbo.ProjectRequirements TO NeuroHirePaymentReviewAppRole;
GRANT SELECT ON OBJECT::dbo.AISkills TO NeuroHirePaymentReviewAppRole;
GRANT SELECT ON OBJECT::dbo.SkillCategories TO NeuroHirePaymentReviewAppRole;
GRANT EXECUTE ON OBJECT::dbo.usp_CreateProject TO NeuroHirePaymentReviewAppRole;
GRANT EXECUTE, REFERENCES ON TYPE::dbo.ProjectRequirementInput TO NeuroHirePaymentReviewAppRole;
GO



GRANT SELECT, INSERT, UPDATE ON dbo.Proposals TO NeuroHirePaymentApp;
GRANT SELECT ON dbo.Freelancers TO NeuroHirePaymentApp;
GRANT SELECT, INSERT, UPDATE ON dbo.ProjectAssignments TO NeuroHirePaymentApp;
GRANT SELECT ON dbo.Projects TO NeuroHirePaymentApp;

