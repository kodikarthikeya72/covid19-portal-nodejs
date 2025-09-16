const express = require('express')
const path = require('path')
const {open} = require('sqlite')
const sqlite3 = require('sqlite3')
const jwt = require('jsonwebtoken')
const bcrypt = require('bcrypt')
const app = express()
app.use(express.json())
const dbPath = path.join(__dirname, './covid19IndiaPortal.db')

let db = null
const initializeDBAndServer = async () => {
  try {
    db = await open({
      filename: dbPath,
      driver: sqlite3.Database,
    })
    app.listen(3000, () => {
      console.log('Server running at localhost 3000')
    })
  } catch (error) {
    console.log(`DB error:${error.message} `)
    process.exit(1)
  }
}
initializeDBAndServer()

const stateObject = obj => {
  return {
    stateId: obj.state_id,
    stateName: obj.state_name,
    population: obj.population,
  }
}

const districtObject = obj => {
  return {
    districtId: obj.district_id,
    districtName: obj.district_name,
    stateId: obj.state_id,
    cases: obj.cases,
    cured: obj.cured,
    active: obj.active,
    deaths: obj.deaths,
  }
}

const authToken = (req, res, next) => {
  const authHeader = req.headers['authorization']
  if (authHeader === undefined) {
    res.status(401)
    res.send('Invalid JWT Token')
  } else {
    const jwtToken = authHeader.split(' ')[1]
    jwt.verify(jwtToken, 'MY_SECRET_TOKEN', async (error, payload) => {
      if (error) {
        res.status(401)
        res.send('Invalid JWT Token')
      } else {
        next()
      }
    })
  }
}

app.post('/login', async (req, res) => {
  const {username, password} = req.body
  const checkUserStatus = `SELECT * FROM user WHERE username='${username}'`
  const dbUser = await db.get(checkUserStatus)
  if (dbUser === undefined) {
    res.status(400)
    res.send('Invalid user')
  } else {
    const isPasswordMatched = await bcrypt.compare(password, dbUser.password)
    if (isPasswordMatched === true) {
      const payload = {
        username: username,
      }
      const jwtToken = jwt.sign(payload, 'MY_SECRET_TOKEN')
      res.send({jwtToken})
    } else {
      res.status(400)
      res.send('Invalid password')
    }
  }
})

app.get('/states/', authToken, async (req, res) => {
  const getStatesQuery = `SELECT * FROM state`
  const dbResponse = await db.all(getStatesQuery)
  res.send(dbResponse.map(item => stateObject(item)))
})

app.get('/states/:stateId/', authToken, async (req, res) => {
  const {stateId} = req.params
  const query3 = `SELECT * FROM state WHERE state_id='${stateId}'`
  const dbResponse = await db.get(query3)
  res.send(stateObject(dbResponse))
})

app.post('/districts/', authToken, async (req, res) => {
  const {districtName, stateId, cases, cured, active, deaths} = req.body
  const query4 = `INSERT INTO district (district_name,state_id,cases,cured,active,deaths) VALUES(
    '${districtName}','${stateId}','${cases}','${cured}','${active}','${deaths}'
  )`
  const dbResponse = await db.run(query4)
  res.send('District Successfully Added')
})

app.get('/districts/:districtId/', authToken, async (req, res) => {
  const {districtId} = req.params
  const query5 = `SELECT * FROM district WHERE district_id='${districtId}'`
  const dbResponse = await db.get(query5)
  res.send(districtObject(dbResponse))
})

app.delete('/districts/:districtId/', authToken, async (req, res) => {
  const {districtId} = req.params
  const query6 = `DELETE FROM district WHERE district_id=${districtId}`
  const dbResponse = await db.run(query6)
  res.send('District Removed')
})

app.put('/districts/:districtId/', authToken, async (req, res) => {
  const {districtId} = req.params
  const {districtName, stateId, cases, cured, active, deaths} = req.body
  const query7 = `UPDATE district SET district_name = '${districtName}',state_id = '${stateId}',cases = '${cases}',cured = '${cured}',active = '${active}',deaths = '${deaths}' WHERE district_id = '${districtId}'`
  const dbResponse = await db.run(query7)
  res.send('District Details Updated')
})

app.get('/states/:stateId/stats/', authToken, async (req, res) => {
  const {stateId} = req.params
  const query8 = `SELECT sum(cases) AS totalCases, sum(cured) AS totalCured, sum(active) AS totalActive, sum(deaths) AS totalDeaths FROM district WHERE state_id = '${stateId}'`
  const dbResponse = await db.get(query8)
  res.send(dbResponse)
})

module.exports = app
