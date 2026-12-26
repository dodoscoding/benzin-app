import { describe, expect, it } from 'vitest';
import { readEngine } from './engines';

const fuel = (label: string) => readEngine({ label, from: 2010, to: 0, tank: 50, average: 6 }, '').fuel;

describe('fuel', () => {
  it.each([
    'CITROEN C4 Hatchback 2.0L HDiF 6AT FWD (136 HP)',
    'DACIA Duster 1.5L CiTD 6MT (110 HP)',
    'HONDA Civic 3 Doors 1.7L CTDi 5MT (101 HP)',
    'HONDA Civic Type S 2.2L i-CTDi 6MT (140 HP)',
    'BMW 3 Series 2.5L TDS 5MT RWD (143 HP)',
    'MITSUBISHI ASX / RVR / Outlander Sport 1.8L DiD 2WD (116 HP)',
    'MITSUBISHI Outlander 2.0L DI-D 6MT (140 HP)',
    'CHEVROLET Captiva 2.0L VCDi 5MT (150 HP)',
    'CITROEN DS 3 Cabrio 1.6L eHDi 5MT (92 HP)',
    'CHEVROLET Captiva 2.2L DSL AWD 6AT (163 HP)',
    'BMW 7 Series (F01/02) 730Ld 6AT RWD (245 HP)',
    'BMW 3 Series (E36) 325tds 5MT RWD (143 HP)',
    'BMW X5 M50d 8AT RWD (400 HP)',
    'BMW X5 3.0L SD 6AT AWD (286 HP)',
    'JAGUAR Jaguar E-Pace D150 6MT AWD (150 HP)',
    'LAND ROVER Freelander - LR2 2.2L eD4 6MT FWD (150 HP)',
    'HYUNDAI i30 Coupe 1.6L CDRi 6MT FWD (128 HP)',
    'RENAULT Espace 2.0L BluedCi 6AT FWD (160 HP)',
    'RENAULT Espace 2.1L dT 5MT FWD (88 HP)',
    'MAZDA 626 (Mk.5) Sedan 2.0L DiTD 5MT FWD (100 HP)',
    'MAZDA 6/Atenza Wagon 2.0L CD 5MT FWD (120 HP)',
    'MAZDA 6/Atenza Wagon 2.0L CRTD 6MT FWD (140 HP)',
    'MITSUBISHI Mitsubishi L200 Club Cab 2.4L MI-D 6MT AWD (154 HP)',
    'NISSAN Patrol LWB 3.0L Di 4AT AWD (160 HP)',
    'SAAB 9-3 Sport Sedan 1.9L TiDS 6MT FWD (150 HP)',
    'FORD C-Max 1.6L Duratorq 5MT FWD (115 HP)',
    'MERCEDES BENZ E-Klasse (W123) 2.0L Turbodiesel 4AT (125 HP)',
    'CHEVROLET Cruze 2.0L ECODIESEL 6AT (163 HP)',
    'AUDI A4 2.0L TDIe 6MT (136 HP)',
    'OPEL Insignia Country Tourer 2.0L AdBlue Start/Stop 6MT FWD (170 HP)',
    'VOLKSWAGEN Golf 2.0L GTD 6MT (184 HP)',
    'HONDA Civic 3 Doors 1.7L i-CDT 5MT (101 HP)',
  ])('reads %s as diesel', (label) => {
    expect(fuel(label)).toBe('diesel');
  });

  it.each([
    'LANCIA Delta 1.8L Di Turbo-Jet 6AT (200 HP)',
    'SAAB 9000 CD 2.0L 5MT (130 HP)',
    'SCION xD 1.8L 5MT (128 HP)',
    'AUDI A1 1.4L TFSI CoD 6MT FWD (140 HP)',
    'AUDI A8 (D3f) 3.2L FSI CVT (260 HP)',
    'HYUNDAI Equus 3.8L GDi V6 6AT (334 HP)',
    'CADILLAC CTS 3.6L SIDI 6AT (311 HP)',
  ])('reads %s as petrol', (label) => {
    expect(fuel(label)).toBe('petrol');
  });
});
