import { HttpInterceptorFn, HttpResponse } from '@angular/common/http';
import { tap } from 'rxjs';

export const timingInterceptor: HttpInterceptorFn = (req, next) => {
  const startTime = Date.now();  // Record the start time

  return next(req).pipe(
    tap({
      next: (event) => {
        if (event instanceof HttpResponse) {
          const endTime = Date.now();
          const timeTaken = endTime - startTime;
          console.log(`Request to ${req.url} took ${timeTaken} ms`);
        }
      },
      error: (err) => {
        const endTime = Date.now();
        const timeTaken = endTime - startTime;
        console.error(`Request to ${req.url} failed after ${timeTaken} ms`);
      }
    })
  );
};
