IF DB_ID(N'NeuroLanceHubDB') IS NULL
BEGIN
    CREATE DATABASE NeuroLanceHubDB;
END;
GO

USE NeuroLanceHubDB;
GO

SELECT N'NeuroLanceHubDB is ready. Run the numbered module scripts next.' AS SetupMessage;
GO
