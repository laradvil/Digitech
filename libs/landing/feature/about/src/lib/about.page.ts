import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LpContentStore } from '@lp/data-access';

const dataTranslation = {
  id: [
    {
      number: '01',
      title: 'Alur kerja yang jelas',
      description:
        'Pesanan, status, dan total dirangkum supaya staf dapat memahami pekerjaan berikutnya dengan cepat.',
    },
    {
      number: '02',
      title: 'Batas toko yang tegas',
      description:
        'Workspace menjaga katalog, pesanan, laporan, dan penetapan akses tetap berada pada lingkup toko yang dipilih.',
    },
    {
      number: '03',
      title: 'Antarmuka yang menyesuaikan',
      description:
        'Bahasa, mata uang, tema, dan kepadatan dapat disesuaikan untuk kebutuhan orang dan perangkat.',
    },
  ],
  en: [
    {
      number: '01',
      title: 'Clear daily workflows',
      description:
        'Orders, status, and totals stay together so staff can quickly understand what needs attention next.',
    },
    {
      number: '02',
      title: 'Clear store boundaries',
      description:
        'Workspaces keep catalogs, orders, reports, and access assignments within the selected store.',
    },
    {
      number: '03',
      title: 'An adaptable interface',
      description:
        'Language, currency, theme, and density can fit the needs of different people and devices.',
    },
  ],
};

@Component({
  selector: 'lp-about-page',
  templateUrl: './about.page.html',
  imports: [RouterLink],
})
export class LpAbout {
  readonly store = inject(LpContentStore);
  readonly principles = computed(() => dataTranslation[this.store.locale()]);
}
