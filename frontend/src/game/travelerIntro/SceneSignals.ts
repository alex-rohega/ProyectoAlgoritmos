import type {VehicleMotion} from './VehiclePhysics';
export interface AnimationSound {id:number;kind:'step'|'stair'|'flash'|'brake'|'door'|'cloth'|'laugh';variant:number;volume:number}
export interface SceneSignals {events:AnimationSound[];cars:VehicleMotion[];jetRpm:number;}
