import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LandingContentStore } from '@lib/landing-data-access';

@Component({
  selector: 'pos-landing-feature-about',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink],
  templateUrl: './landing-feature-about.html',
})
export class LandingFeatureAbout {
  protected readonly store = inject(LandingContentStore);
  protected readonly principles = computed(() => this.store.locale() === 'id'
    ? [
      { number: '01', title: 'Alur kerja yang jelas', description: 'Pesanan, status, dan total dirangkum supaya staf dapat memahami pekerjaan berikutnya dengan cepat.' },
      { number: '02', title: 'Batas toko yang tegas', description: 'Workspace menjaga katalog, pesanan, laporan, dan penetapan akses tetap berada pada lingkup toko yang dipilih.' },
      { number: '03', title: 'Antarmuka yang menyesuaikan', description: 'Bahasa, mata uang, tema, dan kepadatan dapat disesuaikan untuk kebutuhan orang dan perangkat.' },
    ]
    : [
      { number: '01', title: 'Clear daily workflows', description: 'Orders, status, and totals stay together so staff can quickly understand what needs attention next.' },
      { number: '02', title: 'Clear store boundaries', description: 'Workspaces keep catalogs, orders, reports, and access assignments within the selected store.' },
      { number: '03', title: 'An adaptable interface', description: 'Language, currency, theme, and density can fit the needs of different people and devices.' },
    ]);
}
