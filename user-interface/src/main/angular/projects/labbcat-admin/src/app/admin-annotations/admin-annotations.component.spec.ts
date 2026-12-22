import { ComponentFixture, TestBed } from '@angular/core/testing';

import { AdminAnnotationsComponent } from './admin-annotations.component';

describe('AdminAnnotationsComponent', () => {
  let component: AdminAnnotationsComponent;
  let fixture: ComponentFixture<AdminAnnotationsComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AdminAnnotationsComponent]
    })
    .compileComponents();
    
    fixture = TestBed.createComponent(AdminAnnotationsComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
