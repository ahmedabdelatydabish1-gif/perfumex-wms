import { Routes } from '@angular/router';

export const MASTER_DATA_ROUTES: Routes = [
  {
    path: '',
    pathMatch: 'full',
    redirectTo: 'categories',
  },
  { path: 'customers', loadComponent: () => import('./customers/customers.component').then((m) => m.CustomersComponent), title: 'Customers | Perfumex WMS' },
  { path: 'suppliers', loadComponent: () => import('./suppliers/suppliers.component').then((m) => m.SuppliersComponent), title: 'Suppliers | Perfumex WMS' },
  { path: 'barcodes', loadComponent: () => import('./barcodes/barcodes.component').then((m) => m.BarcodesComponent), title: 'Barcodes & Labels | Perfumex WMS' },

  { path: 'gift-sets', loadComponent: () => import('./gift-sets/gift-sets.component').then((m) => m.GiftSetsComponent), title: 'Gift Sets | Perfumex WMS' },
  { path: 'product-conditions', loadComponent: () => import('./product-conditions/product-conditions.component').then((m) => m.ProductConditionsComponent), title: 'Product Conditions | Perfumex WMS' },
  { path: 'items', loadComponent: () => import('./items/items.component').then((m) => m.ItemsComponent), title: 'Items | Perfumex WMS' },
  {
    path: 'categories',
    loadComponent: () => import('./categories/categories.component').then((m) => m.CategoriesComponent),
    title: 'Categories | Perfumex WMS',
  },
  {
    path: 'brands',
    loadComponent: () => import('./brands/brands.component').then((m) => m.BrandsComponent),
    title: 'Brands | Perfumex WMS',
  },
  {
    path: 'brands/:id',
    loadComponent: () => import('./brands/brand-detail.component').then((m) => m.BrandDetailComponent),
    title: 'Brand Details | Perfumex WMS',
  },
  {
    path: 'manufacturers',
    loadComponent: () => import('./manufacturers/manufacturers.component').then((m) => m.ManufacturersComponent),
    title: 'Manufacturers | Perfumex WMS',
  },
  {
    path: 'uoms',
    loadComponent: () => import('./uoms/uoms.component').then((m) => m.UomsComponent),
    title: 'Units of Measure | Perfumex WMS',
  },
  {
    path: 'packaging',
    loadComponent: () => import('./packaging/item-packaging-tab.component').then((m) => m.ItemPackagingTabComponent),
    title: 'UOM & Packaging | Perfumex WMS',
  },
];
