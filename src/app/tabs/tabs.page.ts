import { Component, OnInit } from '@angular/core';
import { sharedImports } from '../shared/sharedImports';

@Component({
  selector: 'app-tabs',
  templateUrl: './tabs.page.html',
  styleUrls: ['./tabs.page.scss'],
  standalone: true,
  imports: [...sharedImports]
})
export class TabsPage implements OnInit {

  constructor() { }

  ngOnInit() {
  }

}
