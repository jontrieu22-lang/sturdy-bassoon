import {ArrowRight,Factory,BookOpen,Swords} from 'lucide-react'
import {IronhavenSkyline} from './IronhavenSkyline'

export function Welcome({compact,begin,skip}:{compact:boolean;begin:()=>void;skip:()=>void}){
 return <div className="welcome">
   <IronhavenSkyline/>
   <p>The machine wars left the world in ruins. As chief of Ironhaven, you lead a small village with a chance to become an empire.</p>
   <div className="victory-goal"><Swords size={24}/>{compact?'Capture all three rival capitals to win.':'Build an empire among five rivals. Play as long as you like.'}</div>
   <ul>
     <li><Factory/>Claim mines and build up your towns.</li>
     <li><BookOpen/>Research new industries and weapons.</li>
     <li><Swords/>Train an army and conquer nearby villages.</li>
   </ul>
   <button className="begin" onClick={begin}>Begin your reign <ArrowRight size={18}/></button>
   <button className="unguided" onClick={skip}>Play without the guide</button>
 </div>
}
