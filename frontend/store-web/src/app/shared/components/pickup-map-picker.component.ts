import { AfterViewInit, Component, ElementRef, EventEmitter, Output, ViewChild, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

export interface PickupLocation {
  lat: number;
  lng: number;
  address: string;
}

@Component({
  selector: 'app-pickup-map-picker',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div style="display: grid; gap: 10px; margin-top: 10px;">
      <div style="display: flex; gap: 8px; align-items: center;">
        <input
          type="text"
          [ngModel]="address()"
          (ngModelChange)="address.set($event)"
          placeholder="Clique no mapa ou busque um endereço de retirada"
          style="flex: 1; padding: 9px 12px; border-radius: 10px; border: 1px solid #E2E8F0; font-size: 13px;"
        />
        <button type="button" (click)="searchAddress()" class="btn-outline" style="font-size: 12px; padding: 8px 12px;">
          Buscar
        </button>
      </div>
      <div
        #mapContainer
        style="height: 220px; width: 100%; border-radius: 12px; border: 1px solid #E2E8F0; overflow: hidden;"
      ></div>
      <small style="font-size: 12px; color: var(--text-muted);">
        Clique no mapa ou arraste o marcador para definir o ponto exato de retirada.
      </small>
    </div>
  `
})
export class PickupMapPickerComponent implements AfterViewInit {
  @ViewChild('mapContainer', { static: true }) mapContainer!: ElementRef<HTMLDivElement>;
  @Output() locationSelected = new EventEmitter<PickupLocation>();

  readonly address = signal('');
  private map: any;
  private marker: any;

  async ngAfterViewInit() {
    await this.loadLeaflet();
    const L = (window as any).L;
    if (!L) return;

    const defaultLat = -23.0067;
    const defaultLng = -44.3182;

    this.map = L.map(this.mapContainer.nativeElement).setView([defaultLat, defaultLng], 14);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap'
    }).addTo(this.map);

    this.marker = L.marker([defaultLat, defaultLng], { draggable: true }).addTo(this.map);

    this.marker.on('dragend', () => {
      const pos = this.marker.getLatLng();
      this.reverseGeocode(pos.lat, pos.lng);
    });

    this.map.on('click', (e: any) => {
      this.marker.setLatLng(e.latlng);
      this.reverseGeocode(e.latlng.lat, e.latlng.lng);
    });
  }

  async searchAddress() {
    const q = this.address().trim();
    if (!q || !this.map || !this.marker) return;

    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(q)}`
      );
      const data = await res.json();
      if (data.length > 0) {
        const lat = Number(data[0].lat);
        const lng = Number(data[0].lon);
        this.map.setView([lat, lng], 16);
        this.marker.setLatLng([lat, lng]);
        this.address.set(data[0].display_name);
        this.locationSelected.emit({ lat, lng, address: data[0].display_name });
      }
    } catch {
      return;
    }
  }

  private async reverseGeocode(lat: number, lng: number) {
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}`
      );
      const data = await res.json();
      const display = data.display_name || `${lat.toFixed(5)}, ${lng.toFixed(5)}`;
      this.address.set(display);
      this.locationSelected.emit({ lat, lng, address: display });
    } catch {
      const fallback = `${lat.toFixed(5)}, ${lng.toFixed(5)}`;
      this.address.set(fallback);
      this.locationSelected.emit({ lat, lng, address: fallback });
    }
  }

  private loadLeaflet(): Promise<void> {
    if ((window as any).L) return Promise.resolve();

    return new Promise((resolve) => {
      const link = document.createElement('link');
      link.rel = 'stylesheet';
      link.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';
      document.head.appendChild(link);

      const script = document.createElement('script');
      script.src = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js';
      script.onload = () => resolve();
      script.onerror = () => resolve();
      document.body.appendChild(script);
    });
  }
}
