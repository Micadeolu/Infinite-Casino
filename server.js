
const express = require('express');
const bodyParser = require('body-parser');
const fs = require('fs');

const app = express();
app.use(bodyParser.json());

let balances = {};  // { routeName: { playerA: x, playerB: y } }
let transactions = [];

// Initialize balances for 25 routes
for(let i=1;i<=25;i++){
  balances['route'+i]={playerA:1000,playerB:1000};
}

// Deposit endpoint
app.post('/deposit/:route/:player', async (req,res)=>{
  let {route, player} = req.params;
  let amount = req.body.amount;
  if(!balances[route]) return res.status(400).json({error:"Invalid route"});
  balances[route][player] += amount;
  transactions.push({type:'deposit',route,player,amount,time:Date.now()});
  fs.writeFileSync('transactions.json',JSON.stringify(transactions,null,2));
  res.json({status:'ok',balance:balances[route][player]});
});

// Withdraw endpoint
app.post('/withdraw/:route/:player', (req,res)=>{
  let {route, player} = req.params;
  let amount = req.body.amount;
  if(!balances[route]) return res.status(400).json({error:"Invalid route"});
  if(balances[route][player]<amount) return res.status(400).json({error:"Insufficient balance"});
  balances[route][player] -= amount;
  transactions.push({type:'withdraw',route,player,amount,time:Date.now()});
  fs.writeFileSync('transactions.json',JSON.stringify(transactions,null,2));
  res.json({status:'ok',balance:balances[route][player]});
});

// Spin endpoint
app.post('/spin/:route', (req,res)=>{
  let {route} = req.params;
  let stake = req.body.stake;
  if(!balances[route]) return res.status(400).json({error:"Invalid route"});
  let scoreA = Math.floor(Math.random()*15);
  let scoreB = Math.floor(Math.random()*15);
  let winner = scoreA>scoreB?'A':scoreB>scoreA?'B':'Draw';
  if(winner==='A'){ balances[route].playerA += stake*0.6; balances[route].playerB -= stake; }
  else if(winner==='B'){ balances[route].playerB += stake*0.6; balances[route].playerA -= stake; }
  transactions.push({type:'spin',route,stake,winner,balance:{...balances[route]},time:Date.now()});
  fs.writeFileSync('transactions.json',JSON.stringify(transactions,null,2));
  res.json({winner,balance:{...balances[route]}});
});

app.listen(process.env.PORT||3000, ()=>console.log('Server running'));
