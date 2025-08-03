import { NgModule } from '@angular/core';
import { BrowserModule } from '@angular/platform-browser';
import { RouteReuseStrategy } from '@angular/router';

import { IonicModule, IonicRouteStrategy } from '@ionic/angular';

import { AppRoutingModule } from './app-routing.module';
import { AppComponent } from './app.component';
import { IonicStorageModule } from '@ionic/storage-angular';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { timingInterceptor } from './interceptor/timing.interceptor';
import { authInterceptor } from './interceptor/auth.interceptor';
import { errorInterceptor } from './interceptor/error.interceptor';
import { loggingInterceptor } from './interceptor/logging.interceptor';
import { cachingInterceptor } from './interceptor/caching.interceptor';

@NgModule({
  declarations: [AppComponent],
  imports: [
    IonicStorageModule.forRoot(),
    BrowserModule, IonicModule.forRoot(), AppRoutingModule
  ],
  providers: [
    { provide: RouteReuseStrategy, useClass: IonicRouteStrategy },
    provideHttpClient(
      withInterceptors([
        authInterceptor,
        timingInterceptor,
        errorInterceptor,
        loggingInterceptor,
        cachingInterceptor
      ])
    ),
  ],
  bootstrap: [AppComponent],
})
export class AppModule { }
