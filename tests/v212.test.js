import test from 'node:test';
import assert from 'node:assert/strict';
import {spokenEntry} from '../experience.js';
const parse=q=>spokenEntry(q,'2027-01-01');
for(const [q,kind,fields] of [
 ['I spent one hundred and fifty rupees on lunch','transactions',{amount:15000,category:'Food',description:'lunch'}],
 ['I paid ₹1,250.50 for petrol yesterday.','transactions',{amount:125050,date:'2026-12-31',category:'Fuel'}],
 ['I received 5000 rupees from Rahul','transactions',{amount:500000,type:'income'}],
 ['I had two dosas for breakfast','meals',{meal:'Breakfast',name:'two dosas'}],
 ['For dinner I ate dal and rice','meals',{meal:'Dinner',name:'dal and rice'}],
 ['I drank five hundred millilitres of water','hydration',{ml:500}],
 ['I drank half a litre of water','hydration',{ml:500}],
 ['I studied AWS for forty five minutes','study',{minutes:45,topic:'AWS'}],
 ['I worked out for one hour and thirty minutes','workouts',{minutes:90}],
 ['I slept seven hours','wellbeing',{sleepHours:7}],
 ['My weight is 82.35 kg','weights',{kg:82.35}],
 ['I walked eight thousand steps','deviceLogs',{steps:8000}],
 ['Remind me to call Mom tomorrow at 6 pm','tasks',{title:'call Mom',date:'2027-01-02',time:'18:00'}]
])test(q,()=>{const result=parse(q);assert.equal(result?.kind,kind);for(const [key,value] of Object.entries(fields))assert.equal(result.record[key],value)});
test('avoid guessing on questions, negatives and ambiguous logs',()=>{
 for(const q of ['I had a meeting','I did not spend 150','What did I spend?','How much water did I drink','I drank 2 glasses of water','I paid 150 and 200','I paid $100','I studied AWS','I spent 150 and drank 200 ml of water','Show breakfast recipes','Review my week','Open meals'])assert.ok(!parse(q)?.record,q)
});
