// Driver-neutral prepared SQL against existing 88-table schema. No network or driver
// import and no DDL. Explicitly NOT wired to local-auth or the public application.
import { authorize, Denied, type Principal } from './auth.ts';
type Scalar=string|number|Date|Buffer|null;
type Result={affectedRows:number};
export interface Connection {
  rows<T>(query:string,params:readonly Scalar[]):Promise<T[]>;
  execute(query:string,params:readonly Scalar[]):Promise<Result>;
  begin():Promise<void>;commit():Promise<void>;rollback():Promise<void>;release():void;
}
export interface Pool {acquire():Promise<Connection>}
type StockRow={available_qty:number;reserved_qty:number;qc:string;variant_id:string;organisation_id:string|null;status:string};
export class MysqlPreparedRepository {
  private readonly supplierPool:Pool;private readonly operationsPool:Pool;
  constructor(supplierPool:Pool,operationsPool:Pool){this.supplierPool=supplierPool;this.operationsPool=operationsPool;}
  async #read<T>(pool:Pool,sql:string,params:Scalar[]){
    const c=await pool.acquire();try{return await c.rows<T>(sql,params);}finally{c.release();}
  }
  async supplierStock(p:Principal){
    authorize(p,['supplier']);
    return this.#read<{id:string;product_id:string;available_qty:number;reserved_qty:number;sold_qty:number;received_quantity:number;unit_minor:string;currency:string}>(this.supplierPool,
      `SELECT l.id,v.product_id,b.available_qty,b.reserved_qty,b.sold_qty,l.received_quantity,a.unit_minor,a.currency
       FROM inventory_lots l JOIN variants v ON v.id=l.variant_id AND v.artisan_id=l.artisan_id
       JOIN lot_balances b ON b.lot_id=l.id JOIN supplier_price_agreements a ON a.id=l.supplier_price_id AND a.artisan_id=l.artisan_id
       WHERE l.artisan_id=? AND l.qc='accepted' ORDER BY l.id LIMIT 500`,[p.org]);
  }
  async supplierLedger(p:Principal){
    authorize(p,['supplier']);
    return this.#read<{id:string;currency:string;signed_minor:string;kind:string;created_at:Date}>(this.supplierPool,
      'SELECT id,currency,signed_minor,kind,created_at FROM ledger_entries WHERE artisan_id=? ORDER BY created_at,id LIMIT 500',[p.org]);
  }
  async buyerOrders(p:Principal){
    authorize(p,['retail','wholesale']);
    return this.#read(this.operationsPool,'SELECT id,currency,status,created_at FROM orders WHERE buyer_id=? ORDER BY created_at,id LIMIT 500',[p.org]);
  }
  async supplierShipments(p:Principal){
    authorize(p,['supplier']);
    return this.#read(this.supplierPool,'SELECT id,consignment_id,shipment_id,variant_id,declared_quantity FROM import_shipment_lines WHERE artisan_id=? ORDER BY created_at,id LIMIT 500',[p.org]);
  }
  async supplierProducts(p:Principal){
    authorize(p,['supplier']);
    return this.#read(this.supplierPool,'SELECT id,product_id,variant_id,revision,proposed_minor,currency,declared_quantity,status FROM supplier_product_submissions WHERE artisan_id=? ORDER BY created_at,id LIMIT 500',[p.org]);
  }
  async wholesalePrices(p:Principal,variantId:string,quantity:number,at:Date){
    authorize(p,['wholesale']);
    if(!Number.isSafeInteger(quantity)||quantity<=0||!Number.isFinite(at.getTime()))throw new Denied();
    return this.#read(this.operationsPool,
      `SELECT p.id,p.currency,p.amount_minor,p.min_quantity FROM prices p
       JOIN price_lists pl ON pl.id=p.price_list_id AND pl.currency=p.currency
       JOIN trade_price_access a ON a.price_list_id=pl.id
       JOIN wholesale_profiles w ON w.organisation_id=a.trade_id
       WHERE a.trade_id=? AND pl.channel='wholesale' AND w.approval_status='approved'
       AND p.variant_id=? AND p.status='approved' AND p.min_quantity<=?
       AND p.valid_from<=? AND (p.valid_until IS NULL OR p.valid_until>?)
       ORDER BY p.min_quantity DESC,p.valid_from DESC,p.id LIMIT 100`,[p.org,variantId,quantity,at,at]);
  }
  async settlementBatches(p:Principal,supplierId:string){
    authorize(p,['owner','finance']);
    return this.#read(this.operationsPool,'SELECT id,artisan_id,currency,period_start,period_end,status,prepared_by,approved_by FROM settlement_batches WHERE artisan_id=? ORDER BY period_end DESC,id LIMIT 500',[supplierId]);
  }
  async importCosts(p:Principal,importId:string){
    authorize(p,['owner','finance']);
    return this.#read(this.operationsPool,'SELECT id,currency,status,created_at FROM import_cost_versions WHERE import_id=? ORDER BY created_at,id LIMIT 500',[importId]);
  }
  // A read-only lock contract for a future transaction orchestrator, never exposed as a route.
  // No real reservation write is provided until reservation/expiry/idempotency migration approval.
  async inspectLotInTransaction(p:Principal,lotId:string){
    authorize(p,['owner','warehouse']);
    const c=await this.operationsPool.acquire();
    try{await c.begin();const rows=await c.rows<StockRow>(
      `SELECT b.available_qty,b.reserved_qty,l.qc,l.variant_id FROM lot_balances b
       JOIN inventory_lots l ON l.id=b.lot_id WHERE b.lot_id=? FOR UPDATE`,[lotId]);
      if(rows.length!==1)throw new Denied();await c.commit();return rows[0];
    }catch(e){await c.rollback();throw e;}finally{c.release();}
  }
}
// Deliberately impossible to activate a real pool in this stage.
// Next-stage runtime must verify environment, engine, schema/versions, TLS and
// independent actual grants before constructing the repository with genuine pools.
export function openProductionRepository():never {throw new Denied();}
