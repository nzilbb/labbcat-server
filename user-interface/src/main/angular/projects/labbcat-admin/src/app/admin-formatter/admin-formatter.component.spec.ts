import { ComponentFixture, TestBed } from '@angular/core/testing';

import { AdminFormatterComponent } from './admin-formatter.component';

describe('AdminFormatterComponent', () => {
  let component: AdminFormatterComponent;
  let fixture: ComponentFixture<AdminFormatterComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AdminFormatterComponent]
    })
    .compileComponents();
    
    fixture = TestBed.createComponent(AdminFormatterComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
