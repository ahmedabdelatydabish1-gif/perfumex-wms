import { Routes } from '@angular/router';

export const MASTER_DATA_ROUTES: Routes = [
  {
    path: '',
    pathMatch: 'full',
    redirectTo: 'categories',
  },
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
