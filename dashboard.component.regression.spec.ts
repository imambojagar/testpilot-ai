import { ComponentFixture, TestBed } from '@angular/core/testing';
import { DashboardComponent } from '../../app/dashboard/dashboard.component';
import { GithubService } from '../../app/core/github.service';
import { ApiService } from '../../app/core/api.service';
import { CUSTOM_ELEMENTS_SCHEMA } from '@angular/core';

describe('DashboardComponent Regression', () => {
  let component: DashboardComponent;
  let fixture: ComponentFixture<DashboardComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [DashboardComponent],
      providers: [
        { provide: GithubService, useValue: {} },
        { provide: ApiService, useValue: {} }
      ],
      schemas: [CUSTOM_ELEMENTS_SCHEMA]
    }).compileComponents();

    fixture = TestBed.createComponent(DashboardComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create dashboard component without throwing errors', () => {
    expect(component).toBeTruthy();
  });

  it('should initialize with empty analysis states', () => {
    expect(component.pullRequests).toEqual([]);
    expect(component.selectedAnalysisResult).toBeUndefined();
  });
});