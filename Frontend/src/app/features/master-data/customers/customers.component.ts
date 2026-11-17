import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MasterDataApi } from '../master-data.api';

@Component({
  selector: 'app-customers', standalone: true,
  imports: [CommonModule, ReactiveFormsModule, MatButtonModule, MatFormFieldModule, MatInputModule, MatSelectModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="master-data" style="padding:24px;max-width:1400px;margin:auto">
      <header class="master-data__header" style="display:flex;justify-content:space-between;align-items:center;margin-bottom:20px">
        <div><h1>Customers</h1><p class="master-data__hint">Customer accounts, delivery preferences and shelf-life requirements.</p></div>
        <button mat-flat-button color="primary" (click)="start()">New customer</button>
      </header>
      <div style="display:flex;gap:12px;flex-wrap:wrap">
        <mat-form-field appearance="outline" style="flex:1;min-width:240px"><mat-label>Search</mat-label><input matInput [value]="search()" (input)="search.set($any($event.target).value);load()"></mat-form-field>
        <mat-form-field appearance="outline"><mat-label>Type</mat-label><mat-select [value]="typeFilter()" (selectionChange)="typeFilter.set($event.value);load()"><mat-option value="">All types</mat-option><mat-option value="Wholesale">Wholesale</mat-option><mat-option value="Retail">Retail</mat-option><mat-option value="Distributor">Distributor</mat-option><mat-option value="VIP">VIP</mat-option></mat-select></mat-form-field>
        <mat-form-field appearance="outline"><mat-label>Status</mat-label><mat-select [value]="statusFilter()" (selectionChange)="statusFilter.set($event.value);load()"><mat-option value="">All statuses</mat-option><mat-option value="Active">Active</mat-option><mat-option value="Inactive">Inactive</mat-option></mat-select></mat-form-field>
      </div>
      <div style="overflow:auto;border:1px solid #e2e8f0;border-radius:8px">
        <table class="master-data__table" style="width:100%;border-collapse:collapse"><thead><tr style="background:#f1f5f9;text-align:left"><th>Code</th><th>Name</th><th>Type</th><th>Country / City</th><th>Contact</th><th>Min shelf life</th><th>Delivery preference</th><th>Status</th><th></th></tr></thead>
          <tbody>@for(c of rows();track c.id){<tr style="border-top:1px solid #e2e8f0"><td>{{c.code}}</td><td>{{c.nameEn}}<br>{{c.nameAr}}</td><td>{{c.type}}</td><td>{{c.countryCode}} / {{c.city}}</td><td>{{c.contactName}}<br>{{c.contactPhone||c.contactEmail}}</td><td>{{c.minimumRemainingShelfLifeDays}} days</td><td>{{c.deliveryPreferences||'Standard'}}</td><td>{{c.status}}</td><td><button mat-button (click)="edit(c)">Edit</button></td></tr>}@empty{<tr><td colspan="9" style="padding:24px;text-align:center">No customers found.</td></tr>}</tbody>
        </table>
      </div>
      @if(editing()){
        <form [formGroup]="form" (ngSubmit)="save()" style="position:fixed;inset:0;background:#0008;z-index:10;display:flex;justify-content:flex-end">
          <div style="background:white;width:620px;max-width:95vw;height:100%;overflow:auto;padding:24px;box-sizing:border-box">
            <h2>{{id()?'Edit customer':'New customer'}}</h2>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px">
              <mat-form-field appearance="outline"><mat-label>Code *</mat-label><input matInput formControlName="code" [readonly]="!!id()"></mat-form-field>
              <mat-form-field appearance="outline"><mat-label>Type</mat-label><mat-select formControlName="type"><mat-option value="Wholesale">Wholesale</mat-option><mat-option value="Retail">Retail</mat-option><mat-option value="Distributor">Distributor</mat-option><mat-option value="VIP">VIP</mat-option></mat-select></mat-form-field>
              <mat-form-field appearance="outline"><mat-label>Name EN *</mat-label><input matInput formControlName="nameEn"></mat-form-field>
              <mat-form-field appearance="outline"><mat-label>Name AR</mat-label><input matInput formControlName="nameAr" dir="rtl"></mat-form-field>
              <mat-form-field appearance="outline"><mat-label>Contact name</mat-label><input matInput formControlName="contactName"></mat-form-field>
              <mat-form-field appearance="outline"><mat-label>Phone</mat-label><input matInput formControlName="contactPhone"></mat-form-field>
              <mat-form-field appearance="outline"><mat-label>Email</mat-label><input matInput type="email" formControlName="contactEmail"></mat-form-field>
              <mat-form-field appearance="outline"><mat-label>Country</mat-label><mat-select formControlName="countryCode" (selectionChange)="onCountryChange($event.value)">@for(country of countries;track country.code){<mat-option [value]="country.code">{{country.name}}</mat-option>}</mat-select></mat-form-field>
              <mat-form-field appearance="outline"><mat-label>City</mat-label><mat-select formControlName="city"><mat-option value="">Choose city</mat-option>@for(city of availableCities();track city){<mat-option [value]="city">{{city}}</mat-option>}</mat-select></mat-form-field>
              <mat-form-field appearance="outline" style="grid-column:1/-1"><mat-label>Address</mat-label><textarea matInput formControlName="address" rows="2"></textarea></mat-form-field>
              <mat-form-field appearance="outline"><mat-label>Delivery preference</mat-label><mat-select formControlName="deliveryPreferences"><mat-option value="Standard">Standard</mat-option><mat-option value="Temperature Controlled">Temperature controlled</mat-option><mat-option value="Fragile">Fragile care</mat-option><mat-option value="Express">Express</mat-option><mat-option value="Morning Delivery">Morning delivery</mat-option></mat-select></mat-form-field>
              <mat-form-field appearance="outline"><mat-label>Minimum remaining shelf life (days)</mat-label><input matInput type="number" min="0" formControlName="minimumRemainingShelfLifeDays"></mat-form-field>
              <mat-form-field appearance="outline"><mat-label>Status</mat-label><mat-select formControlName="status"><mat-option value="Active">Active</mat-option><mat-option value="Inactive">Inactive</mat-option></mat-select></mat-form-field>
            </div>
            <div style="display:flex;justify-content:flex-end;gap:8px"><button mat-button type="button" (click)="editing.set(false)">Cancel</button><button mat-flat-button color="primary" [disabled]="form.invalid">Save</button></div>
          </div>
        </form>
      }
    </section>`
})
export class CustomersComponent {
  private api = inject(MasterDataApi); private fb = inject(FormBuilder);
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
  save(){if(this.form.invalid)return;const value=this.form.getRawValue();const request=this.id()?this.api.updateCustomer(this.id()!,value):this.api.createCustomer(value);request.subscribe(()=>{this.editing.set(false);this.load();});}
}
