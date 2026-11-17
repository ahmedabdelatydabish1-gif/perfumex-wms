using Microsoft.EntityFrameworkCore;
using PerfumexWms.Application.MasterData;
using PerfumexWms.Infrastructure.Persistence;

namespace PerfumexWms.Infrastructure.Services;

public sealed class StockMovementCheckService(AppDbContext db) : IStockMovementCheckService
{
    public async Task<bool> HasStockMovementsAsync(Guid itemId, CancellationToken cancellationToken = default)
    {
        // Check if any stock ledger movement entries exist for this item in the database
        // In this phase of the system, if a StockMovements table or entity is added in later phases,
        // it is dynamically inspected; otherwise defaults to false.
        try
        {
            // Verify if table exists in database schema
            var connection = db.Database.GetDbConnection();
            if (connection.State != System.Data.ConnectionState.Open)
            {
                await connection.OpenAsync(cancellationToken);
            }

            using var cmd = connection.CreateCommand();
            cmd.CommandText = @"
                IF OBJECT_ID(N'dbo.StockMovements', N'U') IS NOT NULL
                    SELECT COUNT(1) FROM dbo.StockMovements WHERE ItemId = @p0
                ELSE IF OBJECT_ID(N'dbo.InventoryTransactions', N'U') IS NOT NULL
                    SELECT COUNT(1) FROM dbo.InventoryTransactions WHERE ItemId = @p0
                ELSE
                    SELECT 0;";
            var p = cmd.CreateParameter();
            p.ParameterName = "@p0";
            p.Value = itemId;
            cmd.Parameters.Add(p);

            var count = Convert.ToInt32(await cmd.ExecuteScalarAsync(cancellationToken));
            return count > 0;
        }
        catch
        {
            // If checking fails (e.g. table doesn't exist yet), return false safely
            return false;
        }
    }
}
