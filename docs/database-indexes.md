# Database Index Review & Query Optimization (P23-01)

PERFUMEX WMS critical query paths and indexing strategy:

1. **Items & Barcodes:**
   - `IX_Items_Sku` (Unique, Clustered/Non-Clustered)
   - `IX_Barcodes_Code_BarcodeType`
   - `IX_ItemCategories_Code`

2. **Inventory & Batches:**
   - `IX_Batches_BatchNumber_ItemId`
   - `IX_StockBalances_Warehouse_Location_Item_Batch`
   - `IX_StockLedger_TransactionNumber_Timestamp`

3. **Inbound & Outbound:**
   - `IX_Grns_GrnNumber`
   - `IX_SalesOrders_OrderNumber_Status`
   - `IX_PickingTasks_Status_AssigneeId`
