import './Header.jsx'
import Header from './Header.jsx'
import LeaveManagerDashboard from './LeaveMenagerDashboard.jsx'
import CalendarHeader from './CalendarHeader.jsx'

function App() {
  return (
    <>
      <Header name="jacopo" />
      <LeaveManagerDashboard> 
        <CalendarHeader />  
        
      </LeaveManagerDashboard>
    </>
  )
  
}

export default App
