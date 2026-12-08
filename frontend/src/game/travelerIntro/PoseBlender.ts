export interface BodyPose { leftShoulder: number; leftElbow: number; rightShoulder: number; rightElbow: number; torso: number; head: number; hip: number; gaze: number; point: number; wave: number; open: number }
export const POSES: Record<string, BodyPose> = {
  idle: {leftShoulder:-.08,leftElbow:.05,rightShoulder:.08,rightElbow:-.05,torso:0,head:0,hip:0,gaze:0,point:0,wave:0,open:0},
  proud:{leftShoulder:-.03,leftElbow:-.4,rightShoulder:.06,rightElbow:.45,torso:0,head:-.01,hip:1,gaze:0,point:0,wave:0,open:0},
  think:{leftShoulder:-.1,leftElbow:-.15,rightShoulder:.48,rightElbow:2.43,torso:.025,head:-.05,hip:-2,gaze:-.4,point:0,wave:0,open:0},
  glasses:{leftShoulder:-.08,leftElbow:-.1,rightShoulder:1.05,rightElbow:1.8,torso:.012,head:-.02,hip:0,gaze:0,point:0,wave:0,open:0},
  point:{leftShoulder:-.08,leftElbow:-.25,rightShoulder:-.55,rightElbow:-1.5,torso:-.014,head:-.015,hip:1,gaze:.25,point:1,wave:0,open:0},
  present:{leftShoulder:.08,leftElbow:-.25,rightShoulder:-.55,rightElbow:-1.3,torso:-.018,head:-.012,hip:0,gaze:.5,point:0,wave:0,open:1},
  money:{leftShoulder:-.2,leftElbow:-.8,rightShoulder:.05,rightElbow:1.6,torso:.04,head:.04,hip:-3,gaze:0,point:0,wave:0,open:0},
  watch:{leftShoulder:-.2,leftElbow:-1.6,rightShoulder:.2,rightElbow:1.5,torso:.035,head:.07,hip:1,gaze:-.3,point:0,wave:0,open:0},
  jacket:{leftShoulder:.12,leftElbow:-1.9,rightShoulder:-.12,rightElbow:1.9,torso:.015,head:.015,hip:0,gaze:0,point:0,wave:0,open:0},
  wave:{leftShoulder:-.08,leftElbow:-.15,rightShoulder:-.7,rightElbow:-2.2,torso:-.01,head:-.012,hip:1,gaze:0,point:0,wave:1,open:0},
  rail:{leftShoulder:-.15,leftElbow:-.35,rightShoulder:.4,rightElbow:.35,torso:.055,head:-.03,hip:0,gaze:.8,point:0,wave:0,open:0},
  laugh:{leftShoulder:-.15,leftElbow:-.5,rightShoulder:.15,rightElbow:.5,torso:-.025,head:-.12,hip:0,gaze:0,point:0,wave:0,open:0},
};
/** Exponential pose interpolation, driven only by cinematic dt. */
export class PoseBlender {
  value = {...POSES.idle};
  reset(name = 'idle') { this.value = {...POSES[name]}; }
  update(target: BodyPose, delta: number) {
    const blend = 1 - Math.exp(-delta * 8);
    for (const key of Object.keys(target) as (keyof BodyPose)[]) this.value[key] += (target[key] - this.value[key]) * blend;
    return this.value;
  }
}
