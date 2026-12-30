import { TestBed } from '@angular/core/testing';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { GithubService } from '../../app/core/github.service';

describe('GithubService', () => {
  let service: GithubService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [HttpClientTestingModule],
      providers: [GithubService]
    });
    service = TestBed.inject(GithubService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('should fetch pull requests for a given repository', () => {
    const mockPrs = [{ id: 1, title: 'Feature PR' }];
    const repo = 'owner/repo';

    service.getPullRequests(repo).subscribe(prs => {
      expect(prs).toEqual(mockPrs);
    });

    const req = httpMock.expectOne(`/api/github/repos/${repo}/pulls`);
    expect(req.request.method).toBe('GET');
    req.flush(mockPrs);
  });
});