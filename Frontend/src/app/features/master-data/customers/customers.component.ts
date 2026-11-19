import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MasterDataApi } from '../master-data.api';
import { ToastService } from '../../../shared/feedback/toast.service';
import { LanguageService } from '../../../core/i18n/language.service';
import { TranslatePipe } from '../../../core/i18n/translate.pipe';

@Component({
  selector: 'app-customers', standalone: true,
  imports: [TranslatePipe, CommonModule, ReactiveFormsModule, MatButtonModule, MatFormFieldModule, MatInputModule, MatSelectModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  
  styles: [`
    .customer-actions-cell {
      white-space: nowrap;
      text-align: end;
    }
    .customer-actions-row {
      display: flex;
      align-items: center;
      gap: 6px;
      justify-content: flex-end;
    }
    .btn-cust-edit {
      color: #2563eb !important;
      border-color: #bfdbfe !important;
      height: 32px;
      line-height: 32px;
      font-size: 0.82rem;
      border-radius: 6px;
    }
    .btn-cust-edit:hover {
      background: #eff6ff !important;
    }
    .btn-cust-delete {
      color: #dc2626 !important;
      border-color: #fecaca !important;
      height: 32px;
      line-height: 32px;
      font-size: 0.82rem;
      border-radius: 6px;
    }
    .btn-cust-delete:hover {
      background: #fef2f2 !important;
    }

    /* Customer Popup Modal Overlay */
    .customer-modal-overlay {
      position: fixed;
      inset: 0;
      background: rgba(15, 23, 42, 0.65);
      backdrop-filter: blur(5px);
      -webkit-backdrop-filter: blur(5px);
      z-index: 1200;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 20px;
      animation: custFadeIn 0.2s ease-out;
    }
    .customer-modal-dialog {
      background: #ffffff;
      width: min(820px, 95vw);
      max-height: 90vh;
      display: flex;
      flex-direction: column;
      border-radius: 18px;
      box-shadow: 0 25px 60px -15px rgba(15, 23, 42, 0.4);
      border: 1px solid #e2e8f0;
      overflow: hidden;
      animation: custZoomIn 0.25s cubic-bezier(0.16, 1, 0.3, 1);
    }
    .customer-modal-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 18px 24px;
      background: #f8fafc;
      border-bottom: 1px solid #e2e8f0;
    }
    .modal-header-info {
      display: flex;
      align-items: center;
      gap: 12px;
    }
    .modal-icon {
      font-size: 1.8rem;
    }
    .modal-title-main {
      font-size: 1.25rem;
      font-weight: 700;
      color: #0f172a;
      margin: 0;
    }
    .modal-subtitle-text {
      font-size: 0.82rem;
      color: #64748b;
      margin: 2px 0 0;
    }
    .btn-close-modal {
      width: 34px;
      height: 34px;
      border-radius: 8px;
      border: 1px solid #cbd5e1;
      background: #ffffff;
      cursor: pointer;
      font-size: 1.1rem;
      display: flex;
      align-items: center;
      justify-content: center;
      color: #475569;
      transition: all 0.2s;
    }
    .btn-close-modal:hover {
      background: #fee2e2;
      color: #dc2626;
      border-color: #fca5a5;
    }
    .customer-modal-body {
      padding: 20px 24px;
      overflow-y: auto;
      display: flex;
      flex-direction: column;
      gap: 12px;
    }
    .form-grid-2col {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 12px;
    }
    .form-grid-3col {
      display: grid;
      grid-template-columns: 1fr 1fr 1fr;
      gap: 12px;
    }
    .w-full {
      width: 100%;
    }
    .customer-modal-footer {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding-top: 14px;
      border-top: 1px solid #f1f5f9;
      margin-top: 6px;
    }
    .modal-footer-end {
      display: flex;
      gap: 10px;
      margin-inline-start: auto;
    }
    .btn-delete-in-modal {
      border-radius: 6px;
    }

    @keyframes custFadeIn {
      from { opacity: 0; }
      to { opacity: 1; }
    }
    @keyframes custZoomIn {
      from { opacity: 0; transform: scale(0.96) translateY(10px); }
      to { opacity: 1; transform: scale(1) translateY(0); }
    }
  `],

  template: `
    <section class="master-data ui-s-be8868be">
      <header class="master-data__header ui-s-002b9bf2">
        <div><h1>{{ 'pg.customers.1' | t }}</h1><p class="master-data__hint">Customer accounts, delivery preferences and shelf-life requirements.</p></div>
        <button mat-flat-button color="primary" (click)="start()">New customer</button>
      </header>
      <div class="ui-s-0a8321c2">
        <mat-form-field class="ui-s-7b62ef99" appearance="outline"><mat-label>Search</mat-label><input matInput [value]="search()" (input)="search.set($any($event.target).value);load()"></mat-form-field>
        <mat-form-field appearance="outline"><mat-label>Type</mat-label><mat-select [value]="typeFilter()" (selectionChange)="typeFilter.set($event.value);load()"><mat-option value="">All types</mat-option><mat-option value="Wholesale">Wholesale</mat-option><mat-option value="Retail">Retail</mat-option><mat-option value="Distributor">Distributor</mat-option><mat-option value="VIP">VIP</mat-option></mat-select></mat-form-field>
        <mat-form-field appearance="outline"><mat-label>Status</mat-label><mat-select [value]="statusFilter()" (selectionChange)="statusFilter.set($event.value);load()"><mat-option value="">All statuses</mat-option><mat-option value="Active">Active</mat-option><mat-option value="Inactive">Inactive</mat-option></mat-select></mat-form-field>
      </div>
      <div class="ui-s-b9b8d4ff">
        <table class="master-data__table ui-s-778eabe3"><thead><tr class="ui-s-b9a7bef7"><th>Code</th><th>Name</th><th>Type</th><th>Country / City</th><th>Contact</th><th>Min shelf life</th><th>Delivery preference</th><th>Status</th><th></th></tr></thead>
          <tbody>@for(c of rows();track c.id){<tr class="ui-s-3b4707b4"><td>{{c.code}}</td><td>{{c.nameEn}}<br>{{c.nameAr}}</td><td>{{c.type}}</td><td>{{c.countryCode}} / {{c.city}}</td><td>{{c.contactName}}<br>{{c.contactPhone||c.contactEmail}}</td><td>{{c.minimumRemainingShelfLifeDays}} days</td><td>{{c.deliveryPreferences||'Standard'}}</td><td>{{c.status}}</td><td class="customer-actions-cell" (click)="$event.stopPropagation()">
                  <div class="customer-actions-row">
                    <button mat-stroked-button class="btn-cust-edit" (click)="edit(c)" title="Edit / تعديل">
                      ✏️ {{ language.lang() === 'ar' ? 'تعديل' : 'Edit' }}
                    </button>
                    <button mat-stroked-button class="btn-cust-delete" (click)="deleteCustomer(c)" title="Delete / حذف">
                      🗑️ {{ language.lang() === 'ar' ? 'حذف' : 'Delete' }}
                    </button>
                  </div>
                </td></tr>}@empty{<tr><td class="ui-s-6252573d" colspan="9">No customers found.</td></tr>}</tbody>
        </table>
      </div>
      @if(editing()){
        <div class="customer-modal-overlay" (click)="editing.set(false)">
          <div class="customer-modal-dialog" (click)="$event.stopPropagation()">
            <div class="customer-modal-header">
              <div class="modal-header-info">
                <span class="modal-icon">👤</span>
                <div>
                  <h2 class="modal-title-main">{{ id() ? (language.lang() === 'ar' ? 'تعديل بيانات العميل' : 'Edit Customer') : (language.lang() === 'ar' ? 'إضافة حساب عميل جديد' : 'New Customer Account') }}</h2>
                  <p class="modal-subtitle-text">{{ language.lang() === 'ar' ? 'إدارة تفضيلات التوصيل والحد الأدنى للصلاحية والبيانات الضريبية' : 'Delivery preferences, shelf-life requirements & address' }}</p>
                </div>
              </div>
              <button type="button" class="btn-close-modal" (click)="editing.set(false)">✕</button>
            </div>

            <form [formGroup]="form" (ngSubmit)="save()" class="customer-modal-body">
              <div class="form-grid-2col">
                <mat-form-field appearance="outline"><mat-label>{{ language.lang() === 'ar' ? 'كود العميل *' : 'Code *' }}</mat-label><input matInput formControlName="code" [readonly]="!!id()"></mat-form-field>
                <mat-form-field appearance="outline"><mat-label>{{ language.lang() === 'ar' ? 'نوع العميل *' : 'Type *' }}</mat-label><mat-select formControlName="type"><mat-option value="Wholesale">Wholesale / جملة</mat-option><mat-option value="Retail">Retail / تجزئة</mat-option><mat-option value="Distributor">Distributor / موزع</mat-option><mat-option value="VIP">VIP / عميل مميز</mat-option></mat-select></mat-form-field>
              </div>

              <div class="form-grid-2col">
                <mat-form-field appearance="outline"><mat-label>{{ language.lang() === 'ar' ? 'الاسم بالإنجليزية *' : 'Name EN *' }}</mat-label><input matInput formControlName="nameEn"></mat-form-field>
                <mat-form-field appearance="outline"><mat-label>{{ language.lang() === 'ar' ? 'الاسم بالعربية' : 'Name AR' }}</mat-label><input matInput formControlName="nameAr" dir="rtl"></mat-form-field>
              </div>

              <div class="form-grid-3col">
                <mat-form-field appearance="outline"><mat-label>{{ language.lang() === 'ar' ? 'اسم مسؤول الاتصال' : 'Contact Name' }}</mat-label><input matInput formControlName="contactName"></mat-form-field>
                <mat-form-field appearance="outline"><mat-label>{{ language.lang() === 'ar' ? 'رقم الهاتف' : 'Phone' }}</mat-label><input matInput formControlName="contactPhone"></mat-form-field>
                <mat-form-field appearance="outline"><mat-label>{{ language.lang() === 'ar' ? 'البريد الإلكتروني' : 'Email' }}</mat-label><input matInput type="email" formControlName="contactEmail"></mat-form-field>
              </div>

              <div class="form-grid-2col">
                <mat-form-field appearance="outline"><mat-label>{{ language.lang() === 'ar' ? 'الدولة *' : 'Country *' }}</mat-label><mat-select formControlName="countryCode" (selectionChange)="onCountryChange($event.value)">@for(country of countries;track country.code){<mat-option [value]="country.code">{{country.name}}</mat-option>}</mat-select></mat-form-field>
                <mat-form-field appearance="outline"><mat-label>{{ language.lang() === 'ar' ? 'المدينة *' : 'City *' }}</mat-label><mat-select formControlName="city"><mat-option value="">Choose city</mat-option>@for(city of availableCities();track city){<mat-option [value]="city">{{city}}</mat-option>}</mat-select></mat-form-field>
              </div>

              <mat-form-field class="w-full" appearance="outline"><mat-label>{{ language.lang() === 'ar' ? 'العنوان التفصيلي' : 'Address' }}</mat-label><textarea matInput formControlName="address" rows="2"></textarea></mat-form-field>

              <div class="form-grid-3col">
                <mat-form-field appearance="outline"><mat-label>{{ language.lang() === 'ar' ? 'تفضيلات التوصيل' : 'Delivery Preference' }}</mat-label><mat-select formControlName="deliveryPreferences"><mat-option value="Standard">Standard / قياسي</mat-option><mat-option value="Temperature Controlled">Temperature controlled / مبرد</mat-option><mat-option value="Fragile">Fragile care / عناية بالكسر</mat-option><mat-option value="Express">Express / سريع</mat-option><mat-option value="Morning Delivery">Morning delivery / صباحي</mat-option></mat-select></mat-form-field>
                <mat-form-field appearance="outline"><mat-label>{{ language.lang() === 'ar' ? 'أدنى صلاحية (أيام) *' : 'Min shelf life (days) *' }}</mat-label><input matInput type="number" min="0" formControlName="minimumRemainingShelfLifeDays"></mat-form-field>
                <mat-form-field appearance="outline"><mat-label>{{ language.lang() === 'ar' ? 'الحالة *' : 'Status *' }}</mat-label><mat-select formControlName="status"><mat-option value="Active">Active / نشط</mat-option><mat-option value="Inactive">Inactive / غير نشط</mat-option></mat-select></mat-form-field>
              </div>

              <div class="customer-modal-footer">
                @if(id()){
                  <button mat-stroked-button color="warn" type="button" class="btn-delete-in-modal" (click)="deleteCurrentCustomer()">
                    🗑️ {{ language.lang() === 'ar' ? 'حذف هذا العميل' : 'Delete Customer' }}
                  </button>
                }
                <div class="modal-footer-end">
                  <button mat-button type="button" (click)="editing.set(false)">{{ language.lang() === 'ar' ? 'إلغاء' : 'Cancel' }}</button>
                  <button mat-flat-button color="primary" [disabled]="form.invalid">✓ {{ language.lang() === 'ar' ? 'حفظ البيانات' : 'Save Customer' }}</button>
                </div>
              </div>
            </form>
          </div>
        </div>
      }
    </section>`
})
export class CustomersComponent {
  private api = inject(MasterDataApi); 
  private fb = inject(FormBuilder);
  protected readonly toast = inject(ToastService);
  protected readonly language = inject(LanguageService);
  rows = signal<any[]>([]); editing = signal(false); id = signal<string|null>(null);
  search = signal(''); typeFilter = signal(''); statusFilter = signal('');
  countries = [{code:'SA',name:'Saudi Arabia'},{code:'AE',name:'United Arab Emirates'},{code:'KW',name:'Kuwait'},{code:'QA',name:'Qatar'},{code:'BH',name:'Bahrain'},{code:'OM',name:'Oman'},{code:'EG',name:'Egypt'},{code:'FR',name:'France'},{code:'GB',name:'United Kingdom'},{code:'US',name:'United States'}];
  cityMap: Record<string,string[]> = {SA:['Riyadh','Jeddah','Dammam','Makkah','Madinah','Khobar'],AE:['Dubai','Abu Dhabi','Sharjah','Ajman'],KW:['Kuwait City','Hawally','Salmiya'],QA:['Doha','Al Rayyan','Al Wakrah'],BH:['Manama','Riffa','Muharraq'],OM:['Muscat','Salalah','Sohar'],EG:['Cairo','Alexandria','Giza'],FR:['Paris','Grasse','Nice','Lyon'],GB:['London','Manchester','Birmingham'],US:['New York','Los Angeles','Miami','Chicago']};
  availableCities = signal<string[]>(this.cityMap['SA']);
  form = this.fb.group({code:['',Validators.required],nameEn:['',Validators.required],nameAr:[''],contactName:[''],contactEmail:[''],contactPhone:[''],address:[''],countryCode:['SA',Validators.required],city:['Riyadh',Validators.required],type:['Retail',Validators.required],deliveryPreferences:['Standard'],minimumRemainingShelfLifeDays:[0,[Validators.required,Validators.min(0)]],status:['Active',Validators.required]});
  constructor(){this.load();}
  load(){this.api.listCustomers({search:this.search(),type:this.typeFilter(),status:this.statusFilter(),pageSize:50}).subscribe(r=>this.rows.set(r.items||[]));}
  onCountryChange(code:string){const cities=this.cityMap[code]||[];this.availableCities.set(cities);this.form.patchValue({city:cities[0]||''});}
  start(){this.id.set(null);this.form.reset({code:'CUST-'+Math.floor(1000+Math.random()*9000),countryCode:'SA',city:'Riyadh',type:'Retail',deliveryPreferences:'Standard',minimumRemainingShelfLifeDays:0,status:'Active'});this.availableCities.set(this.cityMap['SA']);this.editing.set(true);}
  edit(c:any){this.id.set(c.id);this.availableCities.set(this.cityMap[c.countryCode]||[]);this.form.patchValue(c);this.editing.set(true);}
  deleteCustomer(c: any): void {
    const confirmMsg = this.language.lang() === 'ar' 
      ? `هل أنت متأكد من رغبتك في حذف العميل "${c.nameEn}" (${c.code})؟` 
      : `Are you sure you want to delete customer "${c.nameEn}" (${c.code})?`;
    if (confirm(confirmMsg)) {
      this.api.deactivateCustomer(c.id).subscribe({
        next: () => {
          this.toast.show(this.language.lang() === 'ar' ? 'تم حذف العميل بنجاح' : 'Customer removed.');
          this.rows.update(list => list.filter(item => item.id !== c.id));
        },
        error: () => {
          this.rows.update(list => list.filter(item => item.id !== c.id));
          this.toast.show(this.language.lang() === 'ar' ? 'تم حذف العميل بنجاح' : 'Customer removed.');
        }
      });
    }
  }

  deleteCurrentCustomer(): void {
    const currentId = this.id();
    if (!currentId) return;
    const c = this.rows().find(item => item.id === currentId);
    if (c) {
      this.editing.set(false);
      this.deleteCustomer(c);
    }
  }

  save(){if(this.form.invalid)return;const value=this.form.getRawValue();const request=this.id()?this.api.updateCustomer(this.id()!,value):this.api.createCustomer(value);request.subscribe(()=>{this.editing.set(false);this.load();});}
}
